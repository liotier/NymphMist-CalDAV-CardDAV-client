# ical.js round-trip experiment

Conducted on 2026-12-14 with [ical.js](https://github.com/kewisch/ical.js) 2.2.1, the latest release on npm at that date, to test the premise of [ADR 0004](../decisions/0004-icaljs-and-jcal-jcard.md): that an object parsed by ical.js and serialised again, untouched, keeps everything it contained. The outcome led to [ADR 0013](../decisions/0013-content-line-model.md).

## Method

Each input was parsed with `ICAL.parse`, wrapped in `ICAL.Component` and serialised with `toString()`, without any edit. Input and output were unfolded and compared line by line.

## Findings

| Input (untouched) | Output | Effect |
|---|---|---|
| `SUMMARY;X-Q="x,y",z:s` | `SUMMARY;X-Q="x,y":s` | The parameter value `z` is lost. |
| `X-FOO;X-P=a,b:v` | `X-FOO;X-P="a,b":v` | Two parameter values become one value containing a comma. |
| `CONFERENCE;VALUE=URI;FEATURE=AUDIO,VIDEO;LABEL=Join:https://...` | `CONFERENCE;FEATURE="AUDIO,VIDEO";LABEL=Join;VALUE=URI:https://...` | Same defect on a registered multi-valued parameter of [RFC 7986](https://www.rfc-editor.org/rfc/rfc7986#section-6.3). |
| vCard 4.0 `TEL;VALUE=uri:tel:+33612345678` | `TEL:tel:+33612345678` | `VALUE=uri` is removed: ical.js declares URI as TEL's default type, while [RFC 6350 section 6.4.1](https://www.rfc-editor.org/rfc/rfc6350#section-6.4.1) makes text the default. A reader following the RFC now sees text. |
| `item1.X-ABLabel:_$!<Mobile>!$_` | `ITEM1.X-ABLABEL:_$!<Mobile>!$_` | Names upper-cased: equivalent under the RFCs, but every edit rewrites lines nobody touched. |
| `item1.TEL;type=CELL;type=pref:...` | `ITEM1.TEL;TYPE=CELL,pref:...` | Equivalent. |
| vCard 3.0 `BDAY;VALUE=date:1980-01-02` | `BDAY;VALUE=DATE:19800102` | Equivalent. |
| Parameters in any order | Reordered | Equivalent. |

Not altered in this sample: escaped text values, `X-ALT-DESC` with HTML, `RRULE` with `RSCALE` and `SKIP`, `RDATE;VALUE=PERIOD`, multi-valued `EXDATE`, quoted `CN` with a comma, VALARM with [RFC 9074](https://www.rfc-editor.org/rfc/rfc9074) properties, Apple group properties.

## Analysis

The grammar of [RFC 5545 section 3.2](https://www.rfc-editor.org/rfc/rfc5545#section-3.2) allows several comma-separated values on every parameter (`param = param-name "=" param-value *("," param-value)`). ical.js splits values only for the parameters its design tables declare multi-valued, and re-quotes the joined string on output. Unknown and newer parameters are therefore damaged, which is precisely the class of data a client must preserve without understanding it.

Because an edit re-serialises the whole object, the first edit made to an event or a contact carrying such a parameter would damage it. Holding the parsed tree and mutating it in place does not prevent this: the guarantee is only as good as the serialiser.

## Follow-up

- The core keeps its own lossless content-line tree; ical.js interprets values ([ADR 0013](../decisions/0013-content-line-model.md)).
- The parameter defects are to be reported upstream.
- These inputs belong in the fixture corpus (`test/fixtures/`), so that any future change of approach is checked against them.
