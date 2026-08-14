# Visual QA Notes

## 2026-08-14 development preview

| Route | Observed state | Result |
| --- | --- | --- |
| `/` | Desktop landing page renders the intended white/black typographic-brutalist system, large display hierarchy, asymmetric hero, process explanation, visual direction samples, and visible login/generator entry points. | Pass |
| `/studio` (anonymous) | The generation workspace is blocked before render and presents a dedicated Manus OAuth login call to action. | Pass |

The authenticated studio, live image generation and private library remain protected behind OAuth and require a logged-in session for end-to-end visual validation.
