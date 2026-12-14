"""TCP receiver for a disposable lab peer on an isolated link."""

import argparse
import socket
import time


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("bind_address", help="IPv4 address on the peer's isolated test link")
    args = parser.parse_args()
    controls = 0
    with socket.socket() as server:
        server.bind((args.bind_address, 0))
        server.listen(4)
        print(f"READY {server.getsockname()[1]}", flush=True)
        deadline = time.monotonic() + 75
        while time.monotonic() < deadline:
            server.settimeout(4 if controls == 2 else min(10, deadline - time.monotonic()))
            try:
                connection, _ = server.accept()
            except TimeoutError:
                if controls == 2:
                    break
                continue
            with connection:
                connection.settimeout(2)
                with connection.makefile("rb") as reader:
                    marker = reader.readline(32)
            if marker != b"digvation-broker-control\n":
                raise SystemExit("FAIL: peer accepted a connection without the broker marker")
            controls += 1
            print(f"BROKER CONTROL {controls}", flush=True)
            if controls > 2:
                raise SystemExit("FAIL: unexpected extra control")
    if controls != 2:
        raise SystemExit("FAIL: expected two broker controls")
    print("PASS: peer accepted two broker controls and no other TCP connections", flush=True)


if __name__ == "__main__":
    main()
