use dial_core::{parse, serialize, Signal};

fn first(text: &str) -> dial_core::DialElement {
    parse(text).unwrap().expect("an envelope").elements.remove(0)
}

fn err(text: &str) -> String {
    parse(text).unwrap_err().to_string()
}

#[test]
fn an_event_is_written_short_as_before_and_is_its_name_as_json() {
    let el = first(r#"<dial><dial-execute id="w" observe="chapter" yield="text"><step env="board">Go</step></dial-execute></dial>"#);
    assert_eq!(el.observe(), Some(&Signal::Event("chapter".into())));
    assert_eq!(serde_json::to_value(&el).unwrap()["observe"], "chapter");
    let written = serialize(&parse(r#"<dial><dial-execute id="w" observe="chapter"><step env="board">Go</step></dial-execute></dial>"#).unwrap().unwrap());
    assert!(written.contains(r#"observe="chapter""#) && !written.contains("dial-observe"), "{written}");
}

#[test]
fn any_and_all_by_are_read_written_and_read_back_the_same() {
    let src = r#"<dial>
      <dial-execute id="a" yield="text"><dial-observe><all by="chapter"><event name="images"/><any><event name="voice"/><event name="music"/></any></all></dial-observe><step env="board" action="contemplate">Assemble</step></dial-execute>
      <dial-ask id="q" yield="ok" context-key="ok"><dial-observe>
          <any> <event name="draft"/> <event name="redraft"/> </any>
      </dial-observe>Is it right?</dial-ask>
    </dial>"#;
    let env = parse(src).unwrap().unwrap();
    let all = env.elements[0].observe().unwrap();
    assert_eq!(all.events(), vec!["images", "voice", "music"]);
    assert_eq!(serde_json::to_value(all).unwrap(), serde_json::json!({ "all": ["images", { "any": ["voice", "music"] }], "by": "chapter" }));
    // what it waits for is not its words, nor its steps
    assert_eq!(serde_json::to_value(&env.elements[1]).unwrap()["text"], "Is it right?");
    match &env.elements[0] { dial_core::DialElement::Execute(e) => assert_eq!(e.steps[0].command, "Assemble"), _ => panic!() }
    let again = parse(&serialize(&env)).unwrap().unwrap();
    assert_eq!(again.elements[0].observe(), env.elements[0].observe());
    assert_eq!(again.elements[1].observe(), env.elements[1].observe());
}

#[test]
fn whether_it_holds() {
    let s: Signal = serde_json::from_value(serde_json::json!({ "all": ["images", { "any": ["voice", "music"] }], "by": "chapter" })).unwrap();
    assert!(!s.holds(&|n| n == "images"));
    assert!(s.holds(&|n| n == "images" || n == "music"));
}

#[test]
fn what_is_not_a_signal_is_refused_by_name() {
    let act = |inner: &str| format!(r#"<dial><dial-execute id="x"><dial-observe>{inner}</dial-observe><step env="board">Go</step></dial-execute></dial>"#);
    assert!(err(&act(r#"<count n="2"><event name="a"/></count>"#)).contains("Act 'x': <count> is not a signal DIAL reads"));
    assert!(err(&act(r#"<any><event name="a"/></any>"#)).contains("<any> holds two or more"));
    assert!(err(&act(r#"<all><event name="a"/><event name="b"/></all>"#)).contains("says what it is for each of (by)"));
    assert!(err(&act(r#"<any><event name="a"/><event/></any>"#)).contains("names what it is"));
    assert!(err(&act(r#"<event name="a"/><event name="b"/>"#)).contains("holds one signal"));
    assert!(err(&act(r#"words"#)).contains("'words' is not a signal"));
    assert!(err(&act(r#"<any><event name="a"/><event name="b"/>"#)).contains("<any> is not closed"));
    assert!(err(&act(r#"<event name="two words"/>"#)).contains("an event is one name"));
    let both = r#"<dial><dial-execute id="x" observe="a"><dial-observe><any><event name="b"/><event name="c"/></any></dial-observe><step env="board">Go</step></dial-execute></dial>"#;
    assert!(err(both).contains("said once (observe, or dial-observe)"));
}
