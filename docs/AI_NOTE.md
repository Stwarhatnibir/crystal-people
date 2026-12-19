# Short note: how I used AI and what I'd improve

## Why I used AI this way

The weakest part of most performance check-ins isn't the score. It's the comment. Managers reviewing 20 people at the end of a month write "Good work, keep it up" next to a 2/5, forget to explain a sudden drop, or describe personality ("attitude") instead of behaviour. The employee then gets a number with no story behind it. So I put AI at the moment where it changes the outcome: **just before the manager hits submit**.

The **feedback coach** compares the draft comment with the actual scores and last month's scores. It flags what's missing or inconsistent and offers a rewrite. It deliberately leaves `[placeholders]` instead of inventing examples, because a fabricated example in someone's review is worse than no example. The manager stays in control: AI never saves anything, and the app records whether the AI draft was used.

On the employee side, a timeline of numbers is hard to act on. The **growth summary** reads every month's scores and comments together, finds themes the manager keeps repeating (e.g. "double-check entries"), and turns them into three concrete actions. The manager can run the same summary before a 1:1.

Two engineering choices keep it trustworthy rather than decorative:
- **Numbers are computed in code, not by the model.** The LLM gets averages, deltas and trends as facts and only does the language work.
- **Rules first, AI second.** Deterministic checks always run, and the model adds to them but can't overrule them. If the free API is down or rate-limited, the app falls back to rule-based output and says so in the UI.

I chose Google's Gemini API (Flash models) because the free tier is enough for a 20-person team, Flash is fast enough that managers will actually run the check before submitting, and native JSON output mode makes the responses easy to parse reliably. The model is configurable, and the app falls back to other free Flash models if one is retired or rate-limited.

## What I'd improve with more time

1. **Real authentication and an employees table:** Supabase Auth with per-user RLS policies instead of hardcoded users and a service-role backend.
2. **Measure whether the AI helps:** track how often suggestions are accepted and whether `ai_assisted` reviews lead to better next-month scores; also log edit distance between the AI draft and the final comment.
3. **Bias and calibration checks across the team:** flag when one manager's scores drift from the team distribution, or when language differs systematically between groups.
4. **Employee voice:** a self-assessment before the review, with AI highlighting where the employee's and manager's views differ, so the 1:1 starts with the disagreements.
5. **Production hardening:** rate limiting and caching of AI responses (keyed on review IDs), prompt-injection guards on free text, an evaluation set of sample comments for regression-testing prompts, and Hindi/Hinglish support for the feedback coach.
6. **Tests:** unit tests for `computeStats` and `ruleChecks`, and Playwright end-to-end tests for the manager → employee flow.
