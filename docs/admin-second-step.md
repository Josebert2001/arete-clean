# Second sign-in step for admins

The Admin page and every admin database function need a six-digit code from an
authenticator app, on top of the normal sign-in. Getting into an admin's inbox
or Google account is no longer enough. Lecturers, course reps, aides, tutors and
students are not affected.

## Turning it on

Do these in order. Step 3 refuses to run until step 2 is done, so the only admin
cannot be locked out by it.

1. Deploy the app.
2. Open **/admin**, scan the code with an authenticator app, and type the
   six-digit code. Then use **Add a backup device** on the same page to add a
   second phone or a password manager.
3. In the Supabase SQL editor, run
   `supabase/migrations/20261223000000_admin_second_step.sql`. It ends with a
   list of admins and whether each has set up the step.
4. Reload **/admin**. If it still works, you are done.

Between steps 1 and 3 the page asks for a code but the database does not check
it yet.

You enter a code once each time you sign in, not on every visit. Entering a code
can sign you out on other devices where you had not entered one.

## New admins

Someone made an admin sets up their own device the first time they open /admin.
Until then, whoever opens their inbox could set it up instead, so ask them to do
it the same day. Running the migration again shows who has not done it.

## Lost phone

- **You have a backup device:** enter its code, add a new device, then remove the
  lost one.
- **You have none:** the Supabase SQL editor does not depend on this step. Run the
  `DELETE FROM auth.mfa_factors ...` statement in the migration's header with
  your own email, then set up again on /admin straight away.

This makes the Supabase account the last key, so it needs its own two-step sign-in.

## Turning it off

Run this in the Supabase SQL editor. The Admin page still asks for a code, but the
database stops requiring it. Running the migration again turns it back on.

```sql
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN LANGUAGE SQL SECURITY DEFINER STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role = 'admin');
$$;
```
