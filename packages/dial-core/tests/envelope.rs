use dial_core::{extract_prose, parse};
use dial_core::types::DialElement;

#[test]
fn an_enveloped_reply_parses_as_before() {
    let env = parse(r#"<dial><dial-inform>Hi</dial-inform></dial>"#).unwrap().unwrap();
    assert_eq!(env.elements.len(), 1);
    assert_eq!(env.raw, "<dial><dial-inform>Hi</dial-inform></dial>");
}

#[test]
fn elements_without_their_envelope_are_read_as_if_enveloped() {
    let reply = "<dial-inform>That's publishing — bringing in Avvai.</dial-inform>\n<dial-delegate to=\"avvai-publishing-assistant-jity-6cd4b24c\" intent=\"which accounts can publish\"></dial-delegate>";
    let env = parse(reply).unwrap().expect("read as an envelope");
    assert_eq!(env.elements.len(), 2);
    assert!(matches!(env.elements[0], DialElement::Inform(_)));
    assert!(matches!(env.elements[1], DialElement::Delegate(_)));
}

#[test]
fn prose_around_bare_elements_stays_prose_and_the_elements_are_not() {
    let reply = "Sure.\n<dial-inform>Done.</dial-inform>\nThanks!";
    assert_eq!(extract_prose(reply), "Sure.\n \nThanks!");
    assert_eq!(parse(reply).unwrap().unwrap().elements.len(), 1);
}

#[test]
fn a_self_closing_element_alone_is_an_envelope_too() {
    let env = parse(r#"<dial-acknowledge ref="s1"/>"#).unwrap().expect("read as an envelope");
    assert_eq!(env.elements.len(), 1);
}

#[test]
fn plain_text_has_no_envelope_and_is_all_prose() {
    assert!(parse("Just words, no DIAL.").unwrap().is_none());
    assert_eq!(extract_prose("Just words, no DIAL."), "Just words, no DIAL.");
}

fn types(text: &str) -> Vec<String> {
    let json = serde_json::to_value(parse(text).unwrap().unwrap()).unwrap();
    json["elements"].as_array().unwrap().iter().map(|e| e["type"].as_str().unwrap().to_string()).collect()
}

#[test]
fn an_envelope_of_words_alone_says_them_and_an_element_beside_it_is_read() {
    let reply = "<dial version=\"1\">Welcome, let us begin.</dial>\n<dial-ask>Your name?</dial-ask>";
    assert_eq!(types(reply), ["dial-inform", "dial-ask"]);
    assert_eq!(extract_prose(reply), "");
    let env = parse(reply).unwrap().unwrap();
    assert_eq!(env.attributes.version.as_deref(), Some("1"));
}

#[test]
fn an_element_before_the_envelope_and_a_second_envelope_are_read_in_order() {
    let reply = "<dial-ask>One?</dial-ask><dial><dial-inform>Two</dial-inform></dial>then<dial><dial-phatic signal=\"done\"/></dial>";
    assert_eq!(types(reply), ["dial-ask", "dial-inform", "dial-phatic"]);
    assert_eq!(extract_prose(reply), "then");
}

#[test]
fn dial_quoted_as_code_beside_an_envelope_stays_prose() {
    let reply = "Write `<dial-ask>x</dial-ask>`.\n<dial><dial-inform>So.</dial-inform></dial>";
    assert_eq!(types(reply), ["dial-inform"]);
    assert_eq!(extract_prose(reply), "Write `<dial-ask>x</dial-ask>`.");
}

#[test]
fn a_well_formed_envelope_is_unchanged_whatever_text_is_between_its_elements() {
    let xml = "<dial>\n<!-- note -->\nloose\n<dial-inform>a</dial-inform>\n</dial>";
    assert_eq!(parse(xml).unwrap().unwrap().raw, xml);
    assert_eq!(types(xml), ["dial-inform"]);
    assert!(parse("<dial></dial>").unwrap().unwrap().elements.is_empty());
}
