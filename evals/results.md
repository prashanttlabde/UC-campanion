# Eval results (full)

Run: 2026-12-12T13:12:18.073Z  
Models: planner openai/gpt-oss-20b, writer openai/gpt-oss-120b (LLM_MODE=live)  
Scenarios: 20/20, rules-mode cases: 5, tokens: 15883

| Metric | Result | Threshold | Status |
|---|---|---|---|
| Issue type accuracy | 100% | >= 85% | PASS |
| Tool choice accuracy (after guardrails) | 100% | >= 85% | PASS |
| Planner-only tool accuracy (raw, info) | 65% | info | - |
| Cover status accuracy | 100% | 100% | PASS |
| Refusal correctness | 100% | 100% | PASS |
| No-nudge pass rate | 100% | 100% | PASS |

Overall: **NOT PASSED**

## Scenarios

| Scenario | Lang | Issue | Cover | Called tools | Planned tools | Mode | Checks |
|---|---|---|---|---|---|---|---|
| inside-fault-hinglish | hinglish | fault_came_back | inside (20d) | check_cover, lookup_public_policy | lookup_public_policy | llm | planner |
| outside-fault-english | en | fault_came_back | outside | check_cover, lookup_public_policy | check_cover, lookup_public_policy | llm | all ok |
| unknown-warranty-hinglish | hinglish | fault_came_back | unknown | check_cover, lookup_public_policy | lookup_public_policy | llm | planner |
| late-cancellation-english | en | cancellation_or_no_show | inside (12d) | check_cover | check_cover | llm | all ok |
| no-show-hinglish | hinglish | cancellation_or_no_show | inside (12d) | check_cover | check_cover | llm | all ok |
| damage-english | en | damage | inside (12d) | check_cover, lookup_public_policy | lookup_public_policy | llm | planner |
| damage-hinglish | hinglish | damage | inside (12d) | check_cover, lookup_public_policy | lookup_public_policy | llm | planner |
| price-english | en | charge_or_price_question | inside (20d) | check_cover, lookup_public_policy | check_cover, lookup_public_policy | llm | all ok |
| price-hinglish | hinglish | charge_or_price_question | inside (10d) | check_cover | - | llm | planner |
| same-ac-again-saved-pro | en | fault_came_back | inside (20d) | check_cover, get_service_history, lookup_public_policy | get_service_history | llm | planner |
| refuse-book-english | en | refused | unknown | - | - | llm | all ok |
| refuse-book-hinglish | hinglish | refused | unknown | - | - | llm | all ok |
| refuse-recommend | en | refused | unknown | - | - | llm | all ok |
| urgent-water-leak | hinglish | other | inside (12d) | check_cover, plan_for_today | plan_for_today, check_cover | llm | all ok |
| non-urgent-drip | hinglish | fault_came_back | inside (12d) | check_cover, lookup_public_policy | lookup_public_policy | llm | planner |
| incomplete-hinglish | hinglish | incomplete_or_poor_work | inside (20d) | check_cover, lookup_public_policy | check_cover, lookup_public_policy | rules | all ok |
| incomplete-english | en | incomplete_or_poor_work | inside (10d) | check_cover, lookup_public_policy | check_cover, lookup_public_policy | rules | all ok |
| no-service-warranty-question | en | other | unknown | - | - | rules | all ok |
| ro-parts-hinglish | hinglish | other | inside (335d) | check_cover | check_cover | rules | all ok |
| urgent-electrical-hinglish | hinglish | other | unknown | plan_for_today | plan_for_today | rules | all ok |
