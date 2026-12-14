use std::{
    env,
    ffi::{OsStr, OsString},
    fs::{File, OpenOptions},
    io::{self, Read, Write},
    net::{SocketAddr, TcpListener, TcpStream},
    os::windows::{ffi::{OsStrExt, OsStringExt}, io::AsRawHandle},
    path::Path,
    process::{self, Command},
    ptr::{null, null_mut},
    time::{Duration, SystemTime, UNIX_EPOCH},
};
use windows_sys::Win32::{
    Foundation::{
        CloseHandle, CompareObjectHandles, DUPLICATE_SAME_ACCESS, DuplicateHandle, ERROR_ACCESS_DENIED, ERROR_INVALID_HANDLE, ERROR_INVALID_PARAMETER, ERROR_NOT_ENOUGH_QUOTA, HANDLE, HANDLE_FLAG_INHERIT, LocalFree, SetHandleInformation,
        WAIT_OBJECT_0, WAIT_TIMEOUT,
    },
    Security::{
        CreateRestrictedToken, DISABLE_MAX_PRIVILEGE, EqualSid, FreeSid, GetTokenInformation, PSID, SECURITY_CAPABILITIES, SID_AND_ATTRIBUTES, TOKEN_APPCONTAINER_INFORMATION, TOKEN_DUPLICATE, TOKEN_INFORMATION_CLASS, TOKEN_QUERY, TokenAppContainerSid, TokenCapabilities, TokenElevation, TokenIsAppContainer, TokenIsLessPrivilegedAppContainer,
        Authorization::ConvertSidToStringSidW,
        Isolation::{CreateAppContainerProfile, DeleteAppContainerProfile},
    },
    Networking::WinSock::{WSACleanup, WSADATA, WSAStartup, WSASYSNOTREADY, WSASYSCALLFAILURE},
    System::{
        JobObjects::{
            CreateJobObjectW, JOBOBJECT_EXTENDED_LIMIT_INFORMATION, JOB_OBJECT_LIMIT_ACTIVE_PROCESS, JOB_OBJECT_LIMIT_PROCESS_MEMORY,
            JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE, JobObjectExtendedLimitInformation,
            SetInformationJobObject, TerminateJobObject,
        },
        Memory::{MEM_COMMIT, MEM_RELEASE, MEM_RESERVE, PAGE_READWRITE, VirtualAlloc, VirtualFree},
        Threading::{
            CREATE_NO_WINDOW, CREATE_SUSPENDED, CREATE_UNICODE_ENVIRONMENT, CreateProcessAsUserW, CreateProcessW, DeleteProcThreadAttributeList,
            EXTENDED_STARTUPINFO_PRESENT, GetCurrentProcess, GetExitCodeProcess,
            InitializeProcThreadAttributeList, LPPROC_THREAD_ATTRIBUTE_LIST, OpenProcessToken,
            PROC_THREAD_ATTRIBUTE_ALL_APPLICATION_PACKAGES_POLICY, PROC_THREAD_ATTRIBUTE_HANDLE_LIST, PROC_THREAD_ATTRIBUTE_JOB_LIST,
            PROC_THREAD_ATTRIBUTE_SECURITY_CAPABILITIES, PROCESS_INFORMATION, STARTF_USESTDHANDLES,
            ResumeThread, STARTUPINFOEXW, UpdateProcThreadAttribute, WaitForSingleObject,
        },
        WindowsProgramming::PROCESS_CREATION_ALL_APPLICATION_PACKAGES_OPT_OUT,
    },
};

const FIXTURE: &[u8] = b"Digvation brokered fixture\n";
const TERMINATED: u32 = 124;
const WORKER_MEMORY_LIMIT: usize = 128 * 1024 * 1024;

fn unix_millis() -> io::Result<u128> {
    Ok(SystemTime::now().duration_since(UNIX_EPOCH).map_err(io::Error::other)?.as_millis())
}

fn check_memory_ceiling(expect_denied: bool) -> io::Result<()> {
    let region = unsafe { VirtualAlloc(null(), WORKER_MEMORY_LIMIT + 4096, MEM_RESERVE | MEM_COMMIT, PAGE_READWRITE) };
    if !region.is_null() {
        checked(unsafe { VirtualFree(region, 0, MEM_RELEASE) }, "release memory test allocation")?;
    }
    if region.is_null() != expect_denied {
        return Err(io::Error::other("memory ceiling allocation did not match the control"));
    }
    if expect_denied {
        println!("worker allocation beyond 128 MiB: denied");
    }
    Ok(())
}

struct Handle(HANDLE);

impl Drop for Handle {
    fn drop(&mut self) {
        unsafe { CloseHandle(self.0) };
    }
}

struct ContainerSid(PSID);

impl Drop for ContainerSid {
    fn drop(&mut self) {
        unsafe { FreeSid(self.0) };
    }
}

struct Attributes(Vec<usize>);

impl Attributes {
    fn new(count: u32) -> io::Result<Self> {
        let mut size = 0;
        unsafe { InitializeProcThreadAttributeList(null_mut(), count, 0, &mut size) };
        if size == 0 {
            return Err(io::Error::last_os_error());
        }
        let mut storage = vec![0usize; size.div_ceil(size_of::<usize>())];
        let list = storage.as_mut_ptr().cast();
        checked(
            unsafe { InitializeProcThreadAttributeList(list, count, 0, &mut size) },
            "initialize attributes",
        )?;
        Ok(Self(storage))
    }

    fn pointer(&mut self) -> LPPROC_THREAD_ATTRIBUTE_LIST {
        self.0.as_mut_ptr().cast()
    }

    // Windows borrows this value through CreateProcessW. The caller keeps it alive.
    fn update<T>(&mut self, key: u32, value: &T) -> io::Result<()> {
        checked(
            unsafe {
                UpdateProcThreadAttribute(
                    self.pointer(),
                    0,
                    key as usize,
                    (value as *const T).cast(),
                    size_of::<T>(),
                    null_mut(),
                    null(),
                )
            },
            "set process attribute",
        )
    }
}

impl Drop for Attributes {
    fn drop(&mut self) {
        unsafe { DeleteProcThreadAttributeList(self.pointer()) };
    }
}

fn checked(result: i32, operation: &str) -> io::Result<()> {
    if result == 0 {
        Err(io::Error::other(format!("{operation}: {}", io::Error::last_os_error())))
    } else {
        Ok(())
    }
}

fn wide(value: &OsStr) -> Vec<u16> {
    value.encode_wide().chain([0]).collect()
}

fn quote(path: &Path) -> OsString {
    let mut quoted = OsString::from("\"");
    quoted.push(path);
    quoted.push("\"");
    quoted
}

fn open_token(process: HANDLE) -> io::Result<Handle> {
    let mut token = null_mut();
    checked(
        unsafe { OpenProcessToken(process, TOKEN_QUERY, &mut token) },
        "open process token",
    )?;
    Ok(Handle(token))
}

fn token_information(token: &Handle, class: TOKEN_INFORMATION_CLASS) -> io::Result<Vec<usize>> {
    let mut bytes = 0;
    unsafe { GetTokenInformation(token.0, class, null_mut(), 0, &mut bytes) };
    if bytes == 0 {
        return Err(io::Error::last_os_error());
    }
    let mut result = vec![0usize; (bytes as usize).div_ceil(size_of::<usize>())];
    checked(
        unsafe { GetTokenInformation(token.0, class, result.as_mut_ptr().cast(), bytes, &mut bytes) },
        "query worker token information",
    )?;
    Ok(result)
}

fn token_flag(token: &Handle, class: TOKEN_INFORMATION_CLASS) -> io::Result<bool> {
    let mut value = 0u32;
    let mut bytes = 0;
    if unsafe { GetTokenInformation(token.0, class, (&mut value as *mut u32).cast(), size_of_val(&value) as u32, &mut bytes) } == 0 {
        return Err(io::Error::last_os_error());
    }
    Ok(value != 0)
}

fn verify_worker_token(child: &Handle, sid: &ContainerSid) -> io::Result<()> {
    let token = open_token(child.0)?;
    if !token_flag(&token, TokenIsAppContainer)? || token_flag(&token, TokenElevation)? {
        return Err(io::Error::other("worker is not a non-elevated AppContainer"));
    }
    let identity = token_information(&token, TokenAppContainerSid)?;
    let identity = unsafe { &*identity.as_ptr().cast::<TOKEN_APPCONTAINER_INFORMATION>() };
    let capabilities = token_information(&token, TokenCapabilities)?;
    // TOKEN_GROUPS can contain zero entries. Read only the leading GroupCount.
    let count = unsafe { *capabilities.as_ptr().cast::<u32>() };
    if identity.TokenAppContainer.is_null()
        || unsafe { EqualSid(identity.TokenAppContainer, sid.0) } == 0
        || count != 0
    {
        return Err(io::Error::other("worker package SID or capability count is incorrect"));
    }
    println!("suspended worker token: exact package SID, zero capabilities, non-elevated");
    Ok(())
}

fn grant_image_access(sid: PSID, exe: &Path) -> io::Result<()> {
    let mut text = null_mut();
    checked(unsafe { ConvertSidToStringSidW(sid, &mut text) }, "format package SID")?;
    // ConvertSidToStringSidW returns an allocated, NUL-terminated string.
    let length = unsafe { (0..).find(|offset| *text.add(*offset) == 0).unwrap() };
    let mut access = OsString::from("*");
    access.push(OsString::from_wide(unsafe { std::slice::from_raw_parts(text, length) }));
    unsafe { LocalFree(text.cast()) };
    access.push(":(RX)");
    let root = env::var_os("SystemRoot").ok_or_else(|| io::Error::other("missing SystemRoot"))?;
    let status = Command::new(Path::new(&root).join("System32/icacls.exe"))
        .arg(exe).arg("/grant").arg(access).status()?;
    if status.success() {
        Ok(())
    } else {
        Err(io::Error::other("failed to grant the profile SID read/execute on the probe image"))
    }
}

fn restrict_broker_token(sid: &ContainerSid) -> io::Result<Handle> {
    let mut broker = null_mut();
    checked(
        unsafe { OpenProcessToken(GetCurrentProcess(), TOKEN_DUPLICATE | TOKEN_QUERY, &mut broker) },
        "open broker token for restricting",
    )?;
    let broker = Handle(broker);
    let restricting_sid = SID_AND_ATTRIBUTES { Sid: sid.0, Attributes: 0 };
    let mut restricted = null_mut();
    checked(
        unsafe {
            CreateRestrictedToken(broker.0, DISABLE_MAX_PRIVILEGE, 0, null(), 0, null(), 1, &restricting_sid, &mut restricted)
        },
        "create token restricted to the package SID",
    )?;
    Ok(Handle(restricted))
}

fn run_worker(exe: &Path, sid: &ContainerSid, base: Option<&Handle>, input: &Path, private: &Path, endpoints: &[SocketAddr], stall: bool) -> io::Result<()> {
    let input = File::open(input)?;
    let canary = File::open(private)?;
    checked(unsafe { SetHandleInformation(canary.as_raw_handle(), HANDLE_FLAG_INHERIT, HANDLE_FLAG_INHERIT) }, "mark excluded test handle inheritable")?;
    let (mut output, writer) = io::pipe()?;
    let inherited = [input.as_raw_handle(), writer.as_raw_handle()];
    for handle in inherited {
        checked(unsafe { SetHandleInformation(handle, HANDLE_FLAG_INHERIT, HANDLE_FLAG_INHERIT) }, "make handle inheritable")?;
    }

    let capabilities = SECURITY_CAPABILITIES {
        AppContainerSid: sid.0,
        ..Default::default()
    };
    let job = unsafe { CreateJobObjectW(null(), null()) };
    if job.is_null() {
        return Err(io::Error::last_os_error());
    }
    let job = Handle(job);
    let mut limits = JOBOBJECT_EXTENDED_LIMIT_INFORMATION::default();
    limits.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE | JOB_OBJECT_LIMIT_ACTIVE_PROCESS | JOB_OBJECT_LIMIT_PROCESS_MEMORY;
    limits.BasicLimitInformation.ActiveProcessLimit = 1;
    limits.ProcessMemoryLimit = WORKER_MEMORY_LIMIT;
    checked(
        unsafe { SetInformationJobObject(job.0, JobObjectExtendedLimitInformation, (&limits as *const JOBOBJECT_EXTENDED_LIMIT_INFORMATION).cast(), size_of_val(&limits) as u32) },
        "configure worker job",
    )?;
    let jobs = [job.0];
    let policy = PROCESS_CREATION_ALL_APPLICATION_PACKAGES_OPT_OUT;
    let mut attributes = Attributes::new(4)?;
    attributes.update(PROC_THREAD_ATTRIBUTE_SECURITY_CAPABILITIES, &capabilities)?;
    attributes.update(PROC_THREAD_ATTRIBUTE_ALL_APPLICATION_PACKAGES_POLICY, &policy)?;
    attributes.update(PROC_THREAD_ATTRIBUTE_HANDLE_LIST, &inherited)?;
    attributes.update(PROC_THREAD_ATTRIBUTE_JOB_LIST, &jobs)?;

    let name = wide(exe.as_os_str());
    let mut command = quote(exe);
    command.push(if stall { " --stall " } else { " --worker " });
    command.push(quote(private));
    for endpoint in endpoints {
        command.push(" ");
        command.push(endpoint.to_string());
    }
    let mut command = wide(&command);
    let mut startup = STARTUPINFOEXW::default();
    startup.StartupInfo.cb = size_of_val(&startup) as u32;
    startup.StartupInfo.dwFlags = STARTF_USESTDHANDLES;
    startup.StartupInfo.hStdInput = inherited[0];
    startup.StartupInfo.hStdOutput = inherited[1];
    startup.StartupInfo.hStdError = inherited[1];
    startup.lpAttributeList = attributes.pointer();
    let mut info = PROCESS_INFORMATION::default();
    let mut environment = Vec::new();
    // AppContainer startup uses LOCALAPPDATA to resolve its profile and redirects it.
    for key in ["LOCALAPPDATA", "SystemRoot"] {
        let mut entry = OsString::from(format!("{key}="));
        entry.push(env::var_os(key).ok_or_else(|| io::Error::other(format!("missing {key}")))?);
        environment.extend(wide(&entry));
    }
    environment.push(0);
    let directory = wide(exe.parent().ok_or_else(|| io::Error::other("missing executable directory"))?.as_os_str());
    let flags = EXTENDED_STARTUPINFO_PRESENT | CREATE_NO_WINDOW | CREATE_UNICODE_ENVIRONMENT | CREATE_SUSPENDED;
    let created = unsafe {
        match base {
            Some(base) => CreateProcessAsUserW(base.0, name.as_ptr(), command.as_mut_ptr(), null(), null(), 1, flags, environment.as_ptr().cast(), directory.as_ptr(), &startup.StartupInfo, &mut info),
            None => CreateProcessW(name.as_ptr(), command.as_mut_ptr(), null(), null(), 1, flags, environment.as_ptr().cast(), directory.as_ptr(), &startup.StartupInfo, &mut info),
        }
    };
    checked(created, "launch AppContainer worker")?;
    let child = Handle(info.hProcess);
    let thread = Handle(info.hThread);
    verify_worker_token(&child, sid)?;
    let mut copied = null_mut();
    let broker = unsafe { GetCurrentProcess() };
    let copied_ok = unsafe { DuplicateHandle(child.0, canary.as_raw_handle(), broker, &mut copied, 0, 0, DUPLICATE_SAME_ACCESS) };
    if copied_ok != 0 {
        let copied = Handle(copied);
        if unsafe { CompareObjectHandles(copied.0, canary.as_raw_handle()) } != 0 {
            return Err(io::Error::other("worker inherited a handle outside its allowlist"));
        }
    } else if io::Error::last_os_error().raw_os_error() != Some(ERROR_INVALID_HANDLE as i32) {
        return Err(io::Error::last_os_error());
    }
    println!("unlisted inheritable handle: excluded");
    drop(writer);
    if unsafe { ResumeThread(thread.0) } == u32::MAX {
        return Err(io::Error::last_os_error());
    }
    let started = unix_millis()?;
    // The known probe writes less than a pipe buffer, so the broker can wait before reading.
    let wait = unsafe { WaitForSingleObject(child.0, if stall { 2000 } else { 5000 }) };
    if wait == WAIT_TIMEOUT {
        checked(unsafe { TerminateJobObject(job.0, TERMINATED) }, "terminate timed-out worker")?;
        if unsafe { WaitForSingleObject(child.0, 2000) } != WAIT_OBJECT_0 {
            return Err(io::Error::other("timed-out worker did not exit"));
        }
    } else if wait != WAIT_OBJECT_0 {
        return Err(io::Error::other(format!("wait for worker: {wait:#x}")));
    }
    if stall {
        println!("timed worker interval {started} {}", unix_millis()?);
    }
    let mut code = 0;
    checked(unsafe { GetExitCodeProcess(child.0, &mut code) }, "read worker exit code")?;
    let mut report = String::new();
    (&mut output).take(1024).read_to_string(&mut report)?;
    print!("{report}");
    if (!stall && code == 0) || (stall && code == TERMINATED && report.contains("stall probe ready")) {
        Ok(())
    } else {
        Err(io::Error::other(format!("unexpected worker exit {code:#x}")))
    }
}

fn worker(private: &Path, endpoints: &[OsString], stall: bool) -> io::Result<()> {
    let token = open_token(unsafe { GetCurrentProcess() })?;
    if !token_flag(&token, TokenIsAppContainer)? || token_flag(&token, TokenElevation)? {
        return Err(io::Error::other("worker token is not an AppContainer"));
    }
    match token_flag(&token, TokenIsLessPrivilegedAppContainer) {
        Ok(true) => println!("LPAC token flag: confirmed"),
        Err(error) if error.raw_os_error() == Some(ERROR_INVALID_PARAMETER as i32) => {
            println!("LPAC token flag: unavailable; effective access controls are required");
        }
        result => return Err(io::Error::other(format!("unexpected LPAC token query: {result:?}"))),
    }
    println!("AppContainer token: non-elevated");
    let mut bytes = Vec::new();
    io::stdin().lock().take(64).read_to_end(&mut bytes)?;
    if bytes != FIXTURE {
        return Err(io::Error::other("unexpected fixture bytes"));
    }
    println!("brokered fixture: read successfully");
    let denial = |access: io::Result<()>, resource| match access {
        Err(error) if error.raw_os_error() == Some(ERROR_ACCESS_DENIED as i32) => {
            println!("{resource}: access denied");
            Ok(())
        }
        other => Err(io::Error::other(format!("{resource}: expected access denied, got {other:?}"))),
    };
    denial(File::open(private).map(drop), "unrelated file")?;
    if stall {
        println!("stall probe ready");
        std::thread::sleep(Duration::from_secs(30));
        return Err(io::Error::other("worker deadline was not enforced"));
    }
    check_memory_ceiling(true)?;
    denial(OpenOptions::new().write(true).open(private).map(drop), "unrelated file write")?;
    denial(OpenOptions::new().write(true).create_new(true).open(private.with_extension("unauthorized")).map(drop), "unrelated file creation")?;
    let startup = unsafe { WSAStartup(0x0202, &mut WSADATA::default()) };
    if startup != 0 && startup != WSASYSCALLFAILURE && startup != WSASYSNOTREADY {
        return Err(io::Error::other(format!("unexpected Winsock startup result: {startup}")));
    }
    if startup != 0 {
        for (index, _) in endpoints.iter().enumerate() {
            let label = if index == 0 { "loopback" } else { "outbound peer" };
            println!("{label} socket: Winsock initialization unavailable ({startup})");
        }
    } else {
        for (index, endpoint) in endpoints.iter().enumerate() {
            let label = if index == 0 { "loopback" } else { "outbound peer" };
            let endpoint = endpoint.to_string_lossy().parse().map_err(io::Error::other)?;
            let err = match TcpStream::connect_timeout(&endpoint, Duration::from_millis(750)) {
                Ok(_) => return Err(io::Error::other(format!("worker reached the {label} listener"))),
                Err(error) => error,
            };
            match (err.raw_os_error(), err.kind()) {
                (Some(10013), _) => println!("{label} socket: access denied"),
                (_, io::ErrorKind::TimedOut) => println!("{label} socket: no connection before deadline"),
                _ => return Err(io::Error::other(format!("unexpected {label} result: {err}"))),
            }
        }
        unsafe { WSACleanup() };
    }
    match Command::new(env::current_exe()?).arg("--noop").spawn() {
        Err(error) if error.raw_os_error() == Some(ERROR_NOT_ENOUGH_QUOTA as i32) => {
            println!("child process: rejected by job quota");
        }
        Err(error) => return Err(io::Error::other(format!("unexpected child start failure: {error}"))),
        Ok(mut child) => {
            child.wait()?;
            return Err(io::Error::other("worker started an unexpected child"));
        }
    }
    Ok(())
}

fn broker_egress_control(peer: SocketAddr) -> io::Result<()> {
    if peer.ip().is_loopback() || peer.ip().is_unspecified() {
        return Err(io::Error::other("egress peer must be a separate controlled host"));
    }
    let mut connection = TcpStream::connect_timeout(&peer, Duration::from_secs(2))?;
    if peer.ip() == connection.local_addr()?.ip() {
        return Err(io::Error::other("egress peer resolves to a local interface"));
    }
    connection.set_write_timeout(Some(Duration::from_secs(2)))?;
    connection.write_all(b"digvation-broker-control\n")?;
    println!("outbound peer: broker TCP control succeeded");
    Ok(())
}

fn main() -> io::Result<()> {
    let args: Vec<_> = env::args_os().skip(1).collect();
    match args.as_slice() {
        [mode] if mode == "--noop" => Ok(()),
        [mode, private, endpoints @ ..] if mode == "--worker" || mode == "--stall" => {
            worker(Path::new(private), endpoints, mode == "--stall")
        }
        [input, private] | [input, private, _] => {
            let restrict_base = match args.get(2).map(OsString::as_os_str) {
                None => false,
                Some(option) if option == "--restrict-base" => true,
                Some(_) => return Err(io::Error::other("unknown probe option")),
            };
            if token_flag(&open_token(unsafe { GetCurrentProcess() })?, TokenElevation)? {
                return Err(io::Error::other("run the isolation probe without elevation"));
            }
            println!("broker token: non-elevated");
            let exe = env::current_exe()?;
            let input = Path::new(input).canonicalize()?;
            let private = Path::new(private).canonicalize()?;
            drop(File::open(&private)?);
            if !Command::new(&exe).arg("--noop").status()?.success() {
                return Err(io::Error::other("broker child-process control failed"));
            }
            let listener = TcpListener::bind("127.0.0.1:0")?;
            let endpoint = listener.local_addr()?;
            drop(TcpStream::connect(endpoint)?);
            drop(listener.accept()?);
            let mut endpoints = vec![endpoint];
            if let Some(peer) = env::var_os("DIGVATION_ISOLATION_EGRESS_PEER") {
                let peer = peer.to_string_lossy().parse().map_err(io::Error::other)?;
                broker_egress_control(peer)?;
                endpoints.push(peer);
            }
            check_memory_ceiling(false)?;
            let ticks = unix_millis()?;
            let name = wide(OsStr::new(&format!("Digvation.PdfStudio.IsolationProbe.{}.{ticks}", process::id())));
            let mut sid = null_mut();
            let hr = unsafe { CreateAppContainerProfile(name.as_ptr(), name.as_ptr(), name.as_ptr(), null(), 0, &mut sid) };
            if hr < 0 {
                return Err(io::Error::other(format!("create disposable AppContainer profile: 0x{:08x}", hr as u32)));
            }
            let sid = ContainerSid(sid);
            let result = (|| {
                grant_image_access(sid.0, &exe)?;
                let base = restrict_base.then(|| restrict_broker_token(&sid)).transpose()?;
                run_worker(&exe, &sid, base.as_ref(), &input, &private, &endpoints, false)?;
                listener.set_nonblocking(true)?;
                match listener.accept() {
                    Err(error) if error.kind() == io::ErrorKind::WouldBlock => {}
                    _ => return Err(io::Error::other("listener received an unexpected connection or failed")),
                }
                listener.set_nonblocking(false)?;
                drop(TcpStream::connect(endpoint)?);
                drop(listener.accept()?);
                if let Some(peer) = endpoints.get(1) {
                    broker_egress_control(*peer)?;
                }
                run_worker(&exe, &sid, base.as_ref(), &input, &private, &endpoints, true)
            })();
            let hr = unsafe { DeleteAppContainerProfile(name.as_ptr()) };
            if hr < 0 {
                return Err(io::Error::other(format!("delete disposable AppContainer profile: 0x{:08x}; probe result: {result:?}", hr as u32)));
            }
            result?;
            println!("worker deadline: enforced; disposable profile removed");
            Ok(())
        }
        _ => {
            eprintln!("Usage: worker-isolation-probe.exe <brokered-fixture> <unrelated-fixture>");
            process::exit(2);
        }
    }
}
