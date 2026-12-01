-- ============================================================================
-- DSC VIT Bhopal — Official 2026 Club Roster & RBAC Sync (95 Members)
-- ============================================================================
-- Run this in Supabase Dashboard -> SQL Editor -> New Query -> Run.
-- It replaces the old email-less seed in public.club_members with the exact
-- 95-member roster (Name, Reg No, Email, Team, Position) and provisions
-- Panel (super_admin) + Team Leads (team_lead) in public.user_roles.
-- ============================================================================

-- 1. Ensure self-update RLS policy exists so every member can upload their own photo on /profile
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'club_members'
      AND policyname = 'club_members_self_update'
  ) THEN
    CREATE POLICY "club_members_self_update" ON public.club_members
      FOR UPDATE USING (
        lower(email) = public.current_user_email()
      ) WITH CHECK (
        lower(email) = public.current_user_email()
      );
  END IF;
END $$;

-- 2. Clear previous seeded rows without emails / reset roster cleanly
DELETE FROM public.club_members;

-- 3. Insert all 95 members with Name, Reg Number, Email, Team, and Position
INSERT INTO public.club_members (full_name, reg_number, email, team_id, position, title, display_order, is_active)
SELECT
  v.full_name,
  v.reg_number,
  lower(v.email),
  t.id,
  v.position,
  v.title,
  v.display_order,
  true
FROM (VALUES
  -- PANEL (5)
  ('Divish Jain', '24BCG10059', 'divish.24bcg10059@vitbhopal.ac.in', 'panel', 'Panel', 'President', 1),
  ('Kritika Maurya', '24BCE10437', 'kritika.24bce10437@vitbhopal.ac.in', 'panel', 'Panel', 'Vice President', 2),
  ('Aman Panday', '24BEY10038', 'aman.24bey10038@vitbhopal.ac.in', 'panel', 'Panel', 'General Secretary', 3),
  ('Somya Tiwari', '24MIP10143', 'somya.24mip10143@vitbhopal.ac.in', 'panel', 'Panel', 'Joint Secretary', 4),
  ('Shriyash Sahu', '24BET10001', 'shriyash.24bet10001@vitbhopal.ac.in', 'panel', 'Panel', 'Ops Manager', 5),

  -- HR TEAM (8)
  ('Aditya Saini', '24BAI10177', 'aditya.24bai10177@vitbhopal.ac.in', 'hr-team', 'Lead', 'Lead', 10),
  ('Vedant Patil', '24BAI10122', 'vedant.24bai10122@vitbhopal.ac.in', 'hr-team', 'Co-Lead', 'Co-Lead', 20),
  ('Gargi Singh', '24BAI10664', 'gargi.24bai10664@vitbhopal.ac.in', 'hr-team', 'Core Member', 'Core Member', 30),
  ('Swagatika Priyadarshini Sahoo', '25BSA10002', 'swagatika.25bsa10002@vitbhopal.ac.in', 'hr-team', 'Core Member', 'Core Member', 31),
  ('Tanisha Sethi', '25BAI11491', 'tanisha.25bai11491@vitbhopal.ac.in', 'hr-team', 'Core Member', 'Core Member', 32),
  ('Mitali Pandey', '25BCE10282', 'mitali.25bce10282@vitbhopal.ac.in', 'hr-team', 'Core Member', 'Core Member', 33),
  ('Aryan Awasthi', '25BCE11419', 'aryan.25bce11419@vitbhopal.ac.in', 'hr-team', 'Core Member', 'Core Member', 34),
  ('Aryan Raj Mishra', '25MIP10054', 'aryan.25mip10054@vitbhopal.ac.in', 'hr-team', 'Core Member', 'Core Member', 35),

  -- EVENT MANAGEMENT TEAM (17)
  ('Ashutosh Shrivastava', '24BCE11476', 'ashutosh.24bce11476@vitbhopal.ac.in', 'event-management-team', 'Lead', 'Lead', 10),
  ('Arunika Bag', '24MIP10018', 'arunika.24mip10018@vitbhopal.ac.in', 'event-management-team', 'Co-Lead', 'Co-Lead', 20),
  ('Rakshit Yadav', '24BSA10124', 'rakshit.24bsa10124@vitbhopal.ac.in', 'event-management-team', 'Co-Lead', 'Co-Lead', 21),
  ('Divyansh Dhimole', '25BCE10461', 'divyansh.25bce10461@vitbhopal.ac.in', 'event-management-team', 'Core Member', 'Core Member', 30),
  ('Akshat Mujmer', '25MIP10029', 'akshat.25mip10029@vitbhopal.ac.in', 'event-management-team', 'Core Member', 'Core Member', 31),
  ('Ayush Ranjan', '24BSA10045', 'ayush.24bsa10045@vitbhopal.ac.in', 'event-management-team', 'Core Member', 'Core Member', 32),
  ('Prashant Dubey', '24BCY10354', 'prashant.24bcy10354@vitbhopal.ac.in', 'event-management-team', 'Core Member', 'Core Member', 33),
  ('Anushka Dubey', '25BAI11284', 'anushka.25bai11284@vitbhopal.ac.in', 'event-management-team', 'Core Member', 'Core Member', 34),
  ('Bhawesh Kumar Gautam', '25BSA10052', 'bhawesh.25bsa10052@vitbhopal.ac.in', 'event-management-team', 'Core Member', 'Core Member', 35),
  ('Sandeep Ganesh', '25BAI11622', 'sandeep.25bai11622@vitbhopal.ac.in', 'event-management-team', 'Core Member', 'Core Member', 36),
  ('Anvesha Agrawal', '25MIP10003', 'anvesha.25mip10003@vitbhopal.ac.in', 'event-management-team', 'Core Member', 'Core Member', 37),
  ('Satwik Singh', '25BCE10673', 'satwik.25bce10673@vitbhopal.ac.in', 'event-management-team', 'Core Member', 'Core Member', 38),
  ('Anushka Sahu', '25BAI11314', 'anushka.25bai11314@vitbhopal.ac.in', 'event-management-team', 'Core Member', 'Core Member', 39),
  ('Krishna Nishad', '25BCE11329', 'krishna.25bce11329@vitbhopal.ac.in', 'event-management-team', 'Core Member', 'Core Member', 40),
  ('Tejal Sharma', '25MIP10009', 'tejal.25mip10009@vitbhopal.ac.in', 'event-management-team', 'Core Member', 'Core Member', 41),
  ('Abhinav Gomra', '24MIP10039', 'abhinav.24mip10039@vitbhopal.ac.in', 'event-management-team', 'Core Member', 'Core Member', 42),
  ('Siddhi Gupta', '24BCE10846', 'siddhi.24bce10846@vitbhopal.ac.in', 'event-management-team', 'Core Member', 'Core Member', 43),

  -- PR & OUTREACH TEAM (8)
  ('Shalini Pal', '25BHI10018', 'shalini.25bhi10018@vitbhopal.ac.in', 'pr-outreach-team', 'Lead', 'Lead', 10),
  ('Soumya Chouhan', '24MIP10170', 'soumya.24mip10170@vitbhopal.ac.in', 'pr-outreach-team', 'Co-Lead', 'Co-Lead', 20),
  ('Sousthab Mitra', '25BCE10480', 'sousthab.25bce10480@vitbhopal.ac.in', 'pr-outreach-team', 'Core Member', 'Core Member', 30),
  ('Pranjal Bhatnagar', '25BCE10653', 'pranjal.25bce10653@vitbhopal.ac.in', 'pr-outreach-team', 'Core Member', 'Core Member', 31),
  ('Anandita Sharma', '25BAI10658', 'anandita.25bai10658@vitbhopal.ac.in', 'pr-outreach-team', 'Core Member', 'Core Member', 32),
  ('Karan Kumar Gupta', '25BCE11400', 'karan.25bce11400@vitbhopal.ac.in', 'pr-outreach-team', 'Core Member', 'Core Member', 33),
  ('Sivi Shrivastav', '25MIP10153', 'sivi.25mip10153@vitbhopal.ac.in', 'pr-outreach-team', 'Core Member', 'Core Member', 34),
  ('Vijval Singh', '25BCE11394', 'vijval.25bce11394@vitbhopal.ac.in', 'pr-outreach-team', 'Core Member', 'Core Member', 35),

  -- CONTENT TEAM (7)
  ('Jihi Mamtani', '24BAI10400', 'jihi.24bai10400@vitbhopal.ac.in', 'content-team', 'Lead', 'Lead', 10),
  ('Anusha Singh Rajput', '24BAI10549', 'anusha.24bai10549@vitbhopal.ac.in', 'content-team', 'Co-Lead', 'Co-Lead', 20),
  ('Shruti Mishra', '25BCY10042', 'shruti.25bcy10042@vitbhopal.ac.in', 'content-team', 'Core Member', 'Core Member', 30),
  ('Akshat Singh', '25BCE10671', 'akshat.25bce10671@vitbhopal.ac.in', 'content-team', 'Core Member', 'Core Member', 31),
  ('Ananya Pandey', '25MIP10007', 'ananya.25mip10007@vitbhopal.ac.in', 'content-team', 'Core Member', 'Core Member', 32),
  ('Bhavesh Wadhwani', '25BAI10486', 'bhavesh.25bai10486@vitbhopal.ac.in', 'content-team', 'Core Member', 'Core Member', 33),
  ('Ashi Gupta', '25BCE10041', 'ashi.25bce10041@vitbhopal.ac.in', 'content-team', 'Core Member', 'Core Member', 34),

  -- TECHNICAL TEAM (10)
  ('Sumit Tripathi', '24BAI10876', 'sumit.24bai10876@vitbhopal.ac.in', 'technical-team', 'Lead', 'Lead', 10),
  ('Abhishek Bochare', '24BHI10006', 'bochare.24bhi10006@vitbhopal.ac.in', 'technical-team', 'Co-Lead', 'Co-Lead', 20),
  ('Sparsh Kapoor', '24BAI10017', 'sparsh.24bai10017@vitbhopal.ac.in', 'technical-team', 'Core Member', 'Core Member', 30),
  ('Harshit Mohta', '25BCE10337', 'harshit.25bce10337@vitbhopal.ac.in', 'technical-team', 'Core Member', 'Core Member', 31),
  ('Divyanshi Adhikari', '25BCE10721', 'divyanshi.25bce10721@vitbhopal.ac.in', 'technical-team', 'Core Member', 'Core Member', 32),
  ('Monika Sahu', '24BEY10128', 'monika.24bey10128@vitbhopal.ac.in', 'technical-team', 'Core Member', 'Core Member', 33),
  ('Parth Chopra', '25BSA10027', 'parth.25bsa10027@vitbhopal.ac.in', 'technical-team', 'Core Member', 'Core Member', 34),
  ('Anwesha Dhote', '25BAI10996', 'anwesha.25bai10996@vitbhopal.ac.in', 'technical-team', 'Core Member', 'Core Member', 35),
  ('Mansi Kumari', '25BAI11449', 'mansi.25bai11449@vitbhopal.ac.in', 'technical-team', 'Core Member', 'Core Member', 36),
  ('Siddhi Dogne', '25MIM10196', 'siddhi.25mim10196@vitbhopal.ac.in', 'technical-team', 'Core Member', 'Core Member', 37),

  -- SOCIAL MEDIA TEAM (17)
  ('Himesh Jham', '24BEY10178', 'himesh.24bey10178@vitbhopal.ac.in', 'social-media-team', 'Lead', 'Lead', 10),
  ('Shalvi Pandey', '24BCE11141', 'shalvi.24bce11141@vitbhopal.ac.in', 'social-media-team', 'Co-Lead', 'Co-Lead', 20),
  ('Pari Pancholiya', '25BSA10049', 'pari.25bsa10049@vitbhopal.ac.in', 'social-media-team', 'Co-Lead', 'Co-Lead', 21),
  ('Ankit Kumar Yadav', '24BCE11155', 'ankit.24bce11155@vitbhopal.ac.in', 'social-media-team', 'Core Member', 'Core Member', 30),
  ('Rudra Pratap Singh', '25BAI10050', 'rudra.25bai10050@vitbhopal.ac.in', 'social-media-team', 'Core Member', 'Core Member', 31),
  ('Sanidhya Raj', '24BAI10494', 'sanidhya.24bai10494@vitbhopal.ac.in', 'social-media-team', 'Core Member', 'Core Member', 32),
  ('Aarushi Raizada', '25BCE10001', 'aarushi.25bce10001@vitbhopal.ac.in', 'social-media-team', 'Core Member', 'Core Member', 33),
  ('Utkarsh Agrawal', '25BCE10349', 'utkarsh.25bce10349@vitbhopal.ac.in', 'social-media-team', 'Core Member', 'Core Member', 34),
  ('Shrashti Bansal', '25BCE10154', 'shrashti.25bce10154@vitbhopal.ac.in', 'social-media-team', 'Core Member', 'Core Member', 35),
  ('Indrayudh Paul', '25BOE10143', 'indrayudh.25boe10143@vitbhopal.ac.in', 'social-media-team', 'Core Member', 'Core Member', 36),
  ('Riddhima Gupta', '25BAI11626', 'riddhima.25bai11626@vitbhopal.ac.in', 'social-media-team', 'Core Member', 'Core Member', 37),
  ('Aastha Sharma', '25BCE10356', 'aastha.25bce10356@vitbhopal.ac.in', 'social-media-team', 'Core Member', 'Core Member', 38),
  ('Dhanraj Choudhary', '25BCE10624', 'dhanraj.25bce10624@vitbhopal.ac.in', 'social-media-team', 'Core Member', 'Core Member', 39),
  ('Muskan Bhatia', '25BAI10064', 'muskan.25bai10064@vitbhopal.ac.in', 'social-media-team', 'Core Member', 'Core Member', 40),
  ('Abhinav Sharma', '24MIM10241', 'abhinav.24mim10241@vitbhopal.ac.in', 'social-media-team', 'Core Member', 'Core Member', 41),
  ('Aashish', '24BAI10338', 'aashish.24bai10338@vitbhopal.ac.in', 'social-media-team', 'Core Member', 'Core Member', 42),
  ('N Nishchay Reddy', '25BAS10058', 'nishchay.25bas10058@vitbhopal.ac.in', 'social-media-team', 'Core Member', 'Core Member', 43),

  -- DESIGN TEAM (7)
  ('Pranjal Tiwari', '24BCE10558', 'pranjal.24bce10558@vitbhopal.ac.in', 'design-team', 'Lead', 'Lead', 10),
  ('Aditya Pandey', '25BCE11019', 'aditya.25bce11019@vitbhopal.ac.in', 'design-team', 'Co-Lead', 'Co-Lead', 20),
  ('Ishani Sahay', '24BCE10422', 'ishani.24bce10422@vitbhopal.ac.in', 'design-team', 'Co-Lead', 'Co-Lead', 21),
  ('Saumya Dayal', '24BAI10852', 'saumya.24bai10852@vitbhopal.ac.in', 'design-team', 'Core Member', 'Core Member', 30),
  ('Vaibhav Santosh Tiwari', '24BEY10058', 'vaibhav.24bey10058@vitbhopal.ac.in', 'design-team', 'Core Member', 'Core Member', 31),
  ('Abhishek', '25BAI10973', 'abhishek.25bai10973@vitbhopal.ac.in', 'design-team', 'Core Member', 'Core Member', 32),
  ('Drishti Singh', '25BCE11005', 'drishti.25bce11005@vitbhopal.ac.in', 'design-team', 'Core Member', 'Core Member', 33),

  -- PHOTOGRAPHY TEAM (5)
  ('Prabhav Sharma', '24BAI10065', 'prabhav.24bai10065@vitbhopal.ac.in', 'photography-team', 'Lead', 'Lead', 10),
  ('Prince Gupta', '24BCY10022', 'prince.24bcy10022@vitbhopal.ac.in', 'photography-team', 'Co-Lead', 'Co-Lead', 20),
  ('Neha A', '25BAI10795', 'neha.25bai10795@vitbhopal.ac.in', 'photography-team', 'Core Member', 'Core Member', 30),
  ('Vaishnavi Gupta', '25BCE10245', 'vaishnavi.25bce10245@vitbhopal.ac.in', 'photography-team', 'Core Member', 'Core Member', 31),
  ('Parimal Vinod Swami', '25BCE10527', 'parimal.25bce10527@vitbhopal.ac.in', 'photography-team', 'Core Member', 'Core Member', 32),

  -- SOFTWARE DEV TEAM (11)
  ('Neel Pandey', '24BCE10303', 'neel.24bce10303@vitbhopal.ac.in', 'software-dev-team', 'Lead', 'Lead', 10),
  ('Aarush Rahul Patel', '25BCY10047', 'aarush.25bcy10047@vitbhopal.ac.in', 'software-dev-team', 'Co-Lead', 'Co-Lead', 20),
  ('Sanskar', '24BCE11374', 'sanskar.24bce11374@vitbhopal.ac.in', 'software-dev-team', 'Co-Lead', 'Co-Lead', 21),
  ('Nikhil Kumar Tiwari', '25BAI11440', 'nikhil.25bai11440@vitbhopal.ac.in', 'software-dev-team', 'Core Member', 'Core Member', 30),
  ('Shresth Bhargava', '24BSA10161', 'shresth.24bsa10161@vitbhopal.ac.in', 'software-dev-team', 'Core Member', 'Core Member', 31),
  ('Tanishka', '25BCE10056', 'tanishka.25bce10056@vitbhopal.ac.in', 'software-dev-team', 'Core Member', 'Core Member', 32),
  ('Ritik', '24BCE11502', 'ritik.24bce11502@vitbhopal.ac.in', 'software-dev-team', 'Core Member', 'Core Member', 33),
  ('Varun Saini', '25BCE10360', 'varun.25bce10360@vitbhopal.ac.in', 'software-dev-team', 'Core Member', 'Core Member', 34),
  ('Rajnarayan', '24BEC10089', 'rajnarayan.24bec10089@vitbhopal.ac.in', 'software-dev-team', 'Core Member', 'Core Member', 35),
  ('Anish', '25MIM10055', 'anish.25mim10055@vitbhopal.ac.in', 'software-dev-team', 'Core Member', 'Core Member', 36),
  ('Ananya', '24BAI10039', 'ananya.24bai10039@vitbhopal.ac.in', 'software-dev-team', 'Core Member', 'Core Member', 37)
) AS v(full_name, reg_number, email, team_slug, position, title, display_order)
JOIN public.teams t ON t.slug = v.team_slug;

-- 4. Provision RBAC Panel (super_admin) + Team Leads (team_lead) in public.user_roles
INSERT INTO public.user_roles (email, full_name, role, team_id, title, is_active)
SELECT
  lower(v.email),
  v.full_name,
  v.role,
  t.id,
  v.title,
  true
FROM (VALUES
  -- Panel Super Admins
  ('divish.24bcg10059@vitbhopal.ac.in', 'Divish Jain', 'super_admin', 'panel', 'President'),
  ('kritika.24bce10437@vitbhopal.ac.in', 'Kritika Maurya', 'super_admin', 'panel', 'Vice President'),
  ('aman.24bey10038@vitbhopal.ac.in', 'Aman Panday', 'super_admin', 'panel', 'General Secretary'),
  ('somya.24mip10143@vitbhopal.ac.in', 'Somya Tiwari', 'super_admin', 'panel', 'Joint Secretary'),
  ('shriyash.24bet10001@vitbhopal.ac.in', 'Shriyash Sahu', 'super_admin', 'panel', 'Ops Manager'),

  -- Scoped Team Leads (Each can ONLY see & manage their own team)
  ('aditya.24bai10177@vitbhopal.ac.in', 'Aditya Saini', 'team_lead', 'hr-team', 'HR Team Lead'),
  ('ashutosh.24bce11476@vitbhopal.ac.in', 'Ashutosh Shrivastava', 'team_lead', 'event-management-team', 'Event Management Team Lead'),
  ('shalini.25bhi10018@vitbhopal.ac.in', 'Shalini Pal', 'team_lead', 'pr-outreach-team', 'PR & Outreach Team Lead'),
  ('jihi.24bai10400@vitbhopal.ac.in', 'Jihi Mamtani', 'team_lead', 'content-team', 'Content Team Lead'),
  ('sumit.24bai10876@vitbhopal.ac.in', 'Sumit Tripathi', 'team_lead', 'technical-team', 'Technical Team Lead'),
  ('himesh.24bey10178@vitbhopal.ac.in', 'Himesh Jham', 'team_lead', 'social-media-team', 'Social Media Team Lead'),
  ('pranjal.24bce10558@vitbhopal.ac.in', 'Pranjal Tiwari', 'team_lead', 'design-team', 'Design Team Lead'),
  ('prabhav.24bai10065@vitbhopal.ac.in', 'Prabhav Sharma', 'team_lead', 'photography-team', 'Photography Team Lead'),
  ('neel.24bce10303@vitbhopal.ac.in', 'Neel Pandey', 'team_lead', 'software-dev-team', 'Software Dev Team Lead')
) AS v(email, full_name, role, team_slug, title)
JOIN public.teams t ON t.slug = v.team_slug
ON CONFLICT (email) DO UPDATE
SET full_name = EXCLUDED.full_name,
    role = EXCLUDED.role,
    team_id = EXCLUDED.team_id,
    title = EXCLUDED.title,
    is_active = true,
    updated_at = now();
