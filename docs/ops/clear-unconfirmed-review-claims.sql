-- Learning Center: remove a "Reviewed by" claim that no named professional made.
-- "When your child isn't talking as much..." (slug child-not-talking-as-much)
-- came from the original seed file with the line "Reviewed by a licensed
-- speech-language pathologist", but no one has reviewed it yet (it's in the
-- pack with Dr Abike). Clearing it hides the reviewer line and the
-- "Therapist-reviewed" mark; the article itself stays published.
-- When the review is done, fill the reviewer fields in Admin > Learning.
-- Safe to run more than once.

-- 1. Every published article that currently shows a reviewer, so you can
--    spot any other claim that isn't backed by a real review.
select slug, title, reviewed_by, reviewer_credentials, reviewed_on
from learning_articles
where status = 'published'
  and reviewed_by is not null
order by slug;

-- 2. Clear the unconfirmed claim on this one article.
update learning_articles
set reviewed_by = null,
    reviewer_credentials = null,
    reviewed_on = null
where slug = 'child-not-talking-as-much'
  and reviewed_by = 'Reviewed by a licensed speech-language pathologist';

-- 3. Check: this article should now show null reviewer fields.
select slug, reviewed_by, reviewer_credentials, reviewed_on
from learning_articles
where slug = 'child-not-talking-as-much';
