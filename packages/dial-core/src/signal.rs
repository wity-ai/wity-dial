//! What an act waits for — its signal: an event (a name something yields), or several composed.
//!
//!   observe="chapter"                                 an event: performed whenever `chapter` is yielded (the short form)
//!   <dial-observe><any>                               any of them: whenever one of them is yielded
//!       <event name="images"/><event name="voice"/>
//!   </any></dial-observe>
//!   <dial-observe><all by="chapter">                  all of them, for each item of `by`: once what each is has been
//!       <event name="images"/><event name="voice"/>   yielded from the same item of `by` (the same `chapter`)
//!   </all></dial-observe>
//!
//! The forms are bounded; one DIAL does not read is refused by name, never dropped — an act waiting on something
//! unread would run at the wrong time, or never. `any` and `all` compose (an `any` inside an `all`), each of two or more:
//! one of one is that one, written as it. As JSON an event is its name (as the short form was), the others
//! `{ "any": [...] }` and `{ "all": [...], "by": name }`.

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(untagged)]
pub enum Signal {
    /// A name something yields.
    Event(String),
    /// Any one of them.
    Any { any: Vec<Signal> },
    /// All of them, for each item of `by`: what each is, yielded from the same item.
    All { all: Vec<Signal>, by: String },
}

impl Signal {
    /// The names it waits on, each once, in the order written (`by` is not one: it says how they are grouped).
    pub fn events(&self) -> Vec<&str> {
        let mut out: Vec<&str> = Vec::new();
        self.each_event(&mut |n| if !out.contains(&n) { out.push(n) });
        out
    }

    fn each_event<'a>(&'a self, f: &mut impl FnMut(&'a str)) {
        match self {
            Signal::Event(n) => f(n),
            Signal::Any { any } => any.iter().for_each(|s| s.each_event(f)),
            Signal::All { all, .. } => all.iter().for_each(|s| s.each_event(f)),
        }
    }

    /// Whether it holds, given the names yielded (for an `all`, those from one item of its `by`).
    pub fn holds(&self, yielded: &dyn Fn(&str) -> bool) -> bool {
        match self {
            Signal::Event(n) => yielded(n),
            Signal::Any { any } => any.iter().any(|s| s.holds(yielded)),
            Signal::All { all, .. } => all.iter().all(|s| s.holds(yielded)),
        }
    }

    /// The short form, when it has one: a single event.
    pub fn as_event(&self) -> Option<&str> {
        match self { Signal::Event(n) => Some(n), _ => None }
    }

    /// Whether it is one DIAL writes: names of one word, `any`/`all` of two or more, `by` a name — or why not.
    pub fn check(&self) -> Result<(), String> {
        match self {
            Signal::Event(n) => name(n, "an event"),
            Signal::Any { any } => several(any, "any"),
            Signal::All { all, by } => { name(by, "all's by")?; several(all, "all") }
        }
    }

    /// As written inside `<dial-observe>` (an event alone is written as `observe`, not here).
    pub fn to_xml(&self) -> String {
        match self {
            Signal::Event(n) => format!(r#"<event name="{}"/>"#, crate::escape::escape_attr(n)),
            Signal::Any { any } => format!("<any>{}</any>", any.iter().map(Signal::to_xml).collect::<String>()),
            Signal::All { all, by } => format!(r#"<all by="{}">{}</all>"#, crate::escape::escape_attr(by), all.iter().map(Signal::to_xml).collect::<String>()),
        }
    }
}

fn name(n: &str, what: &str) -> Result<(), String> {
    if n.is_empty() || n.chars().any(char::is_whitespace) { Err(format!("{what} is one name ('{n}')")) } else { Ok(()) }
}

fn several(of: &[Signal], what: &str) -> Result<(), String> {
    if of.len() < 2 { return Err(format!("<{what}> holds two or more (one of one is that one)")); }
    of.iter().try_for_each(Signal::check)
}

/// Read what is inside `<dial-observe>`: its signal, or why it is not one.
pub fn signal_of_xml(inner: &str) -> Result<Signal, String> {
    let tag = regex::Regex::new(r#"<(/?)(\w[\w-]*)((?:[^>"']|"[^"]*"|'[^']*')*?)(/?)>"#).unwrap();
    // each tag in turn; only space between them
    let mut tokens = Vec::new();
    let mut at = 0;
    for c in tag.captures_iter(inner) {
        let m = c.get(0).unwrap();
        if !inner[at..m.start()].trim().is_empty() { return Err(format!("'{}' is not a signal (event, any, all)", inner[at..m.start()].trim())); }
        at = m.end();
        tokens.push((c[1].to_string(), c[2].to_string(), c[3].to_string(), &c[4] == "/"));
    }
    if !inner[at..].trim().is_empty() { return Err(format!("'{}' is not a signal (event, any, all)", inner[at..].trim())); }
    let mut i = 0;
    let s = read(&tokens, &mut i)?;
    if i != tokens.len() { return Err("<dial-observe> holds one signal (several: inside any or all)".into()); }
    s.check()?;
    Ok(s)
}

type Token = (String, String, String, bool);   // closing, name, attributes, self-closing

fn read(tokens: &[Token], i: &mut usize) -> Result<Signal, String> {
    let Some((closing, tag, attrs, alone)) = tokens.get(*i) else { return Err("<dial-observe> holds a signal (event, any, all)".into()) };
    if !closing.is_empty() { return Err(format!("</{tag}> closes nothing")); }
    *i += 1;
    let attr = |n: &str| crate::parser::attr(attrs, n);
    match tag.as_str() {
        "event" => {
            if !alone { return Err("<event/> stands alone".into()); }
            attr("name").map(Signal::Event).ok_or_else(|| "an <event/> names what it is (name)".into())
        }
        "any" | "all" => {
            if *alone { return Err(format!("<{tag}> holds two or more")); }
            let mut of = Vec::new();
            while let Some((c, t, ..)) = tokens.get(*i) {
                if !c.is_empty() {
                    if t != tag { return Err(format!("</{t}> closes nothing (<{tag}> is open)")); }
                    *i += 1;
                    return Ok(if tag == "any" { Signal::Any { any: of } } else {
                        Signal::All { all: of, by: attr("by").ok_or("an <all> says what it is for each of (by)")? }
                    });
                }
                of.push(read(tokens, i)?);
            }
            Err(format!("<{tag}> is not closed"))
        }
        other => Err(format!("<{other}> is not a signal DIAL reads (event, any, all)")),
    }
}
