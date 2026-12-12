Extract fields from a customer's own booking text. Reply with JSON only. Include only fields you can see in the text; leave out anything else. Never guess.

Fields:
- category: one of ac, appliance, water_purifier, plumbing, electrical, cleaning, salon, other
- service_date: YYYY-MM-DD, only if a full date is stated
- work_done: under 200 characters, what was done, in the customer's words
- warranty_days: whole number of days, only if the text states a number of days of warranty or guarantee

Output: {"category":"","service_date":"","work_done":"","warranty_days":0}
