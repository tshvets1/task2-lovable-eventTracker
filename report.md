# Project Report

## Tools Used
- Chat GPT
- Lovable
- Supabase

## Techniques Used
I copied the technical requirements into Chat GPT and asked it to generate step-by-step prompts for Lovable. There were 8 steps to cover all the requirements.

## Problems
I created a database in supabase, seed the data and everything and after that I created a connection to my supabase account in lovable.
Then I created a new lovable project and ask to use an existing supabase schema.
It created, but it didn't use my existing supabase project, and I didn't find a way to change the database for the existing lovable project. So I had to create a new lovable project and in the initial prompt textbox - there is a "+" button where you can point to existing resources. Otherwise lovable creates a new database in the cloud, and you can't access this database directly in supabase.

Also I wasted 30 mins figuring out how to export a zip with my code from lovable. And then I realized I just need to ask in the lovable chat to generate a zip for me (used credits for that). It even provided all instructions how to build and run this downloaded code locally.