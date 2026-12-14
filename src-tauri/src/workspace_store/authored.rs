use serde::{Deserialize, Serialize};

const MAX_DOCUMENT_BYTES: usize = 144 * 1024;

#[derive(Clone, Debug, Deserialize, Serialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub(super) struct EditorPosition {
    anchor: usize,
    head: usize,
    #[serde(rename = "scrollTop")]
    scroll_top: usize,
}

impl EditorPosition {
    pub(super) fn valid_for(&self, text: &str) -> bool {
        let end = text.encode_utf16().count() + text.bytes().filter(|byte| *byte == b'\n').count() + 2;
        self.anchor > 0 && self.head > 0 && self.anchor < end && self.head < end
            && self.scroll_top <= 10_000_000
    }
}

#[derive(Clone, Debug, Deserialize, Serialize, PartialEq)]
#[serde(tag = "type", rename_all = "lowercase", deny_unknown_fields)]
pub(super) enum DraftDocument {
    Doc { content: Vec<Paragraph> },
}

#[derive(Clone, Debug, Deserialize, Serialize, PartialEq)]
#[serde(tag = "type", rename_all = "lowercase", deny_unknown_fields)]
pub(super) enum Paragraph {
    Paragraph {
        #[serde(default, skip_serializing_if = "Option::is_none")]
        attrs: Option<ParagraphStyle>,
        #[serde(default, skip_serializing_if = "Vec::is_empty")]
        content: Vec<TextRun>,
    },
}

#[derive(Clone, Debug, Deserialize, Serialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub(super) struct ParagraphStyle {
    align: Option<String>,
    line: Option<String>,
    after: Option<String>,
}

#[derive(Clone, Debug, Deserialize, Serialize, PartialEq)]
#[serde(tag = "type", rename_all = "lowercase", deny_unknown_fields)]
pub(super) enum TextRun {
    Text {
        text: String,
        #[serde(default, skip_serializing_if = "Vec::is_empty")]
        marks: Vec<Mark>,
    },
}

#[derive(Clone, Debug, Deserialize, Serialize, PartialEq)]
#[serde(tag = "type", rename_all = "lowercase", deny_unknown_fields)]
pub(super) enum Mark {
    Bold,
    Italic,
    Underline,
    Strike,
    Font { attrs: Value },
    Size { attrs: Value },
    Color { attrs: Value },
    Background { attrs: Value },
    Tracking { attrs: Value },
    Link { attrs: Value },
}

#[derive(Clone, Debug, Deserialize, Serialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub(super) struct Value {
    value: String,
}

impl Mark {
    fn valid(&self) -> bool {
        match self {
            Self::Bold | Self::Italic | Self::Underline | Self::Strike => true,
            Self::Font { attrs } => ["Segoe UI", "Arial", "Georgia", "Consolas"].contains(&attrs.value.as_str()),
            Self::Size { attrs } => ["9", "10", "11", "12", "14", "16", "18", "22", "28", "36", "48"].contains(&attrs.value.as_str()),
            Self::Color { attrs } => ["Ink", "Blue", "Green", "Red", "Purple"].contains(&attrs.value.as_str()),
            Self::Background { attrs } => ["Yellow", "Mint", "Lavender"].contains(&attrs.value.as_str()),
            Self::Tracking { attrs } => ["0", "0.25", "0.5", "1"].contains(&attrs.value.as_str()),
            Self::Link { attrs } => {
                attrs.value.len() <= 2048 && !attrs.value.chars().any(char::is_control)
                    && tauri::Url::parse(&attrs.value).is_ok_and(|url| {
                        url.scheme() == "https" && url.host().is_some() && url.username().is_empty()
                            && url.password().is_none() && url.as_str() == attrs.value
                    })
            }
        }
    }
}

impl DraftDocument {
    pub(super) fn valid_for(&self, plain_text: &str) -> bool {
        let Self::Doc { content } = self;
        if content.is_empty() || serde_json::to_vec(self).map_or(true, |bytes| bytes.len() > MAX_DOCUMENT_BYTES) {
            return false;
        }
        let mut lines = plain_text.split('\n');
        for Paragraph::Paragraph { attrs, content } in content {
            let Some(mut line) = lines.next() else { return false };
            if attrs.as_ref().is_some_and(|style| {
                style.align.as_deref().is_some_and(|value| !["left", "center", "right", "justify"].contains(&value))
                    || style.line.as_deref().is_some_and(|value| !["1.2", "1.5", "2"].contains(&value))
                    || style.after.as_deref().is_some_and(|value| !["0", "6", "12"].contains(&value))
            }) {
                return false;
            }
            for TextRun::Text { text, marks } in content {
                let Some(rest) = line.strip_prefix(text) else { return false };
                if text.is_empty() || marks.len() > 10 || marks.iter().any(|mark| !mark.valid())
                    || marks.iter().enumerate().any(|(index, mark)| marks[..index].iter().any(|previous| {
                        std::mem::discriminant(previous) == std::mem::discriminant(mark)
                    }))
                {
                    return false;
                }
                line = rest;
            }
            if !line.is_empty() {
                return false;
            }
        }
        lines.next().is_none()
    }
}
