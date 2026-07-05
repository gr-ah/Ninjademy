-- Fix a systemic authoring bug: ~112 fill-in questions were seeded with a
-- compound "X or Y" string as their single `answer` value (e.g. "4th or
-- fourth", "2, 3, 5, or 7"). The exact-match grading logic in the answer
-- route can never satisfy a compound string, so students typing ANY of the
-- intended-acceptable forms were marked wrong. Confirmed live in prod via
-- session_questions: e.g. question 0309b396-... ("4th or fourth") rejected
-- both "4th" and "Fourth" submissions across 4 separate real sessions.
--
-- Fix: add a proper multi-answer column and split each compound string into
-- a canonical `answer` plus real `answer_alternatives`. Some questions have
-- multiple genuinely-valid answers (e.g. any prime under 10), so collapsing
-- to one canonical value would keep rejecting the others — this preserves
-- every originally-intended alternative.
ALTER TABLE public.questions ADD COLUMN answer_alternatives text[];

UPDATE public.questions
SET answer = CASE id
  WHEN '0309b396-7ed1-4be1-9b48-12740d4a6526' THEN '4th'
  WHEN '079c0f67-539c-4448-8d7e-4a961b771d17' THEN 'second'
  WHEN '4a90d2f3-1632-4e92-9e33-dbb97bb4f84d' THEN 'second'
  WHEN '491cfd6d-c7ed-466f-8bc4-ab88e255030d' THEN '½'
  WHEN 'f8773e45-8ecd-43be-8ece-75317b625efb' THEN '2:45 PM'
  WHEN '81f9b362-f8ba-4832-a4b3-946cc3cda1f5' THEN '1'
  WHEN 'f58d63b2-2736-451b-94c0-4ffed14bc963' THEN '11'
  WHEN 'e994b3f6-cc02-43ed-9a9a-242de24c5f37' THEN '2'
  WHEN 'dc3fb8d9-f4ea-40e7-b477-8e9669b4ee08' THEN '1/2'
  WHEN '372816e3-7d68-48c0-92f1-aa8501a3a336' THEN '3/6'
  WHEN '18403496-aad2-484c-961f-bb9e7500e13d' THEN '5/10'
  WHEN '270eb0fc-eaff-49af-ba7e-51eb941aeec5' THEN '4/8'
  WHEN '861b8533-8095-46f9-b13a-2eb0628bf056' THEN '4/10'
  WHEN '141e87d5-b1f4-46fe-a8c1-b4551579b2d7' THEN '20/8'
  WHEN 'a6b500b3-efa0-49d2-8d39-c78b418d2ee1' THEN '15/24'
  WHEN '6acd483e-3453-48ea-a44e-3dff8df2b19e' THEN '7/2'
  WHEN '7a0f079b-5609-43ab-aae0-ccc135e8baf5' THEN '7/2'
  WHEN 'cf16bd1c-8f1d-45bd-a5d3-916277217ae8' THEN '1/2'
  WHEN 'f8ee74e2-f29e-4bc3-9535-6272b9642611' THEN 't'
  WHEN '548685e8-12ae-4eaf-9f07-d61951760066' THEN 'y/6'
  WHEN '89ee634a-8077-4a68-9c76-a80bd0cd71fd' THEN '$3 per notebook'
  WHEN '85adee28-3d75-431d-9a9e-9d58a61cbe61' THEN '125.6 cubic cm'
  WHEN 'dff7c6d0-65e5-4964-835f-ec84cd9dedf5' THEN 'members'
  WHEN 'ba0402dc-4d37-4838-9dff-3d95fe8fc902' THEN '/t/'
  WHEN '98a94b6e-ce72-47c0-87e6-38212fb1b767' THEN 'is'
  WHEN '10972b8e-4701-43f5-a940-74c8810e4ca9' THEN 'thing'
  WHEN '858fc78a-7d43-4e5f-9389-86272d3eee97' THEN '/k/'
  WHEN '98badb0a-78d0-43aa-b64e-69569f2f5ee5' THEN 'main'
  WHEN 'b035f652-223c-4035-9f35-7d153e00ff55' THEN 'drooping'
  WHEN '256f294c-464c-4e73-bdea-548bf9e2c436' THEN 'rarely'
  WHEN 'e44109c0-0de0-4acf-acd3-7b1b31064a1a' THEN 'a million'
  WHEN 'f544964b-3225-459c-a4a0-698bd830637b' THEN 'sick'
  WHEN 'c66c11e7-224c-4532-9b01-421a88306be7' THEN 'honey'
  WHEN '16640543-5f8d-4350-b5aa-75eb902098c1' THEN 'difficult'
  WHEN 'c65bf416-4b50-49d4-b0b7-67ef7064de62' THEN 'organized'
  WHEN 'c2c1a967-f795-499e-83de-f64464606ef5' THEN 'illustration'
  WHEN 'd48f4072-505b-4abc-aa03-26a2cdf47f5a' THEN 'dark'
  WHEN '0d51a423-cc21-484e-b1c9-3814441c61a5' THEN 'evidence'
  WHEN 'd887eb99-870d-4a45-a36b-4f49200d7713' THEN 'word choice'
  WHEN 'cd844ccc-54f9-4cd1-9cb0-f24023dd8f99' THEN 'awe'
  WHEN '705b5349-2b7d-440f-a6e9-4dc05e4b251b' THEN 'parallelism'
  WHEN 'f6805477-de6d-43b7-a634-865e1f62d363' THEN 'problem-solution'
  WHEN '96155e43-5661-4781-9f97-8a86b6e30149' THEN 'dark'
  WHEN 'd6a91a8f-54cb-4121-83e8-4b9e0dfe49c8' THEN 'unnamed'
  WHEN '02ae032e-0671-406e-ac5a-5fb966285aac' THEN 'logical'
  WHEN 'c3c40274-b0f6-4124-bcd8-54ee5226300b' THEN 'purpose'
  WHEN 'cd06fb4d-d60c-4095-96db-430c1483b3d6' THEN 'knowledge'
  WHEN '63e5da77-7cab-4f08-9e57-afe4686d9d07' THEN 'premise'
  WHEN 'fe932ce0-6ab5-44db-9861-620c962edc05' THEN 'dread'
  WHEN '4c830bbb-89dd-4d85-ab02-34d3d9c9f5b9' THEN 'implicit evidence'
  WHEN 'b3688fbe-3f04-4c1f-8032-bea14082da97' THEN 'false'
  WHEN 'b1a381b3-2fd4-4ada-b8eb-5ad4bcfaca25' THEN 'first'
  WHEN '2ca78431-faab-45f1-b5a3-26e12d7d49f6' THEN 'comic'
  WHEN '66a6a6da-f326-472e-b17a-ba04a4ba5357' THEN 'false cause'
  WHEN '14f5cbbe-0b86-4735-b893-b94dd0379b21' THEN 'bandwagon'
  WHEN '317883dd-5e3b-4a97-b8d2-621f59d3e9f8' THEN 'false cause'
  WHEN '5da47d0f-f60d-44d4-bf00-efafd1019a69' THEN 'appeal to ignorance'
  WHEN '69b9b613-cdc2-4a9b-a7ae-37264c2ac7bb' THEN 'tone'
  WHEN 'a44ee48e-d8ea-4679-913a-a4f5776889f1' THEN 'parallel narrative'
  WHEN 'bdbaa101-6190-4c68-b0de-c1b123887826' THEN 'axe'
  WHEN 'f5984fbf-66b3-4eff-92d0-b125570c4278' THEN 'soil'
  WHEN 'd8989feb-7392-4d94-9715-8badaec695fa' THEN 'Solar'
  WHEN 'd650b19d-441a-4306-90b2-4b72e4689d70' THEN 'predator'
  WHEN '99c2afb3-9ba6-4279-8e59-b44ce6bca843' THEN 'quills'
  WHEN 'abdd1242-0b84-4d4f-afe1-3451dd98d40f' THEN 'light'
  WHEN '047f28fe-6dfc-4593-836f-3778bde9d9c7' THEN 'marsh'
  WHEN '7725935e-3dcf-4cce-adf2-644ce2bbccd2' THEN 'cat'
  WHEN '11b599ef-7c24-4f65-baf9-622601841e6a' THEN 'I'
  WHEN 'ed6329cc-4cc2-48cc-b358-28b04c49caf8' THEN 'exclaimed'
  WHEN 'f10e3b40-256e-4bc8-8e2f-6bf75afac269' THEN 'sunny'
  WHEN 'b7893716-961f-45ee-bf20-7024c98010a4' THEN 'severe'
  WHEN '1d3124b3-4a95-47f9-9431-7f1b7a5374c3' THEN 'James''s'
  WHEN 'c4223cf0-fafb-4839-8eac-050b15bfb6af' THEN 'position'
  WHEN '90286a70-d2ab-408a-a0d6-34fba1fdc64b' THEN 'beginning'
  WHEN '41b2b950-118b-4120-9876-8d989b34b14e' THEN 'arguable'
  WHEN 'd1466f15-8542-4f6c-9f1b-52be5f6a1652' THEN 'introduction'
  WHEN '026a18a9-49e7-4785-91d8-57c66164d398' THEN 'interpolation'
  WHEN '6b366b39-90f6-4788-89d1-1cf6ea366e4e' THEN 'ellipsis'
  WHEN 'd4e8cc10-e13c-4668-a07c-1ef75523753f' THEN 'position'
  WHEN 'eb395d45-40ab-4177-8d80-b6419bb8b3c6' THEN 'possibility'
  WHEN '07fac153-a5ca-44d8-a4db-232eee0a15c5' THEN 'may'
  WHEN '3d9672d1-6c77-4352-ab46-e738e507a498' THEN 'might'
  WHEN '94bdcea3-c4b3-4ab4-aafc-d69ef253ed62' THEN 'thesis'
  WHEN 'aea32277-00e2-4c11-847f-1adcf97ce8ff' THEN 'could'
  WHEN '29c41160-2fe3-4da0-b257-d96b1d75e7a5' THEN 'thesis'
  WHEN '15c0b150-48ca-4de2-b3fa-96ce25912737' THEN 'apparently'
  WHEN 'ff397b83-8009-408d-b160-514339813efc' THEN 'proofreading'
  WHEN '214c7550-8863-405e-b3a6-ccce14618b79' THEN 'modifies'
  WHEN '3149a82c-206e-4a70-accd-7a830488b837' THEN 'absolute'
  WHEN '25770100-ec4d-483f-a0e2-051a81e6350b' THEN 'viewpoint'
  WHEN '715f803e-cddb-48a8-a89c-1f6a954c34e4' THEN 'may'
  WHEN 'ae327cc5-2267-4fad-bd01-068ac2632014' THEN 'counterarguments'
  WHEN '0b888d79-98b5-4519-a2e6-b6f64f1ce257' THEN '8.0'
  WHEN 'a32bcd99-9436-41d9-9fa6-b8babeba512a' THEN '''Python'''
  WHEN '31b0099c-48ea-43b7-8cf2-98cc010ba959' THEN '10.0'
  WHEN 'a5ba1b22-01bc-44dc-a8fc-758b09ac8d1c' THEN '''dog'''
  WHEN 'a0bfd9ba-abe1-4f95-b787-5106ee0bc417' THEN '11.0'
  WHEN '48405a50-f86d-4310-a566-81ba903ec8ee' THEN '''Paris'''
  WHEN '42e3bd71-79a8-44f7-ae36-0e3c6bb40e6f' THEN 'n(n-1)/2'
  WHEN '5ababa75-499c-4286-8f91-00661889ad02' THEN '10'
  WHEN '13dc7d8f-4b33-4224-8cb7-3dbf51ab31fb' THEN '1000000'
  WHEN 'bfdd10a4-966b-4afa-b52f-b9a1f7caaa46' THEN '10'
  WHEN 'd31150a7-4cca-467c-84e4-78bea646891d' THEN '10000'
  WHEN '1c58e99d-8238-4751-a5c9-ccfc3a91270e' THEN '50000'
  WHEN 'fe535bf7-ce79-4efc-8c27-ac6ee0c5ed86' THEN '1000'
  WHEN '40a731f2-c150-458d-a906-9aff1b7d17b1' THEN 'negligible'
  WHEN 'c58b73e3-5632-4555-8d1f-162a33574a26' THEN '[2, 4, 8, 6]'
  WHEN '66e1f0a6-3fde-47d2-857c-fbcbc87893c8' THEN 'n-1'
  WHEN '1b55fd00-e2c0-4b42-969d-b6daf53a191d' THEN '1000000'
  WHEN 'ba2530a7-ab1e-4991-8dea-67ed66826d33' THEN '132000'
  WHEN '5518e29e-b9df-448d-aa00-d552daf2c54f' THEN '0.5'
  WHEN 'c7fdf576-f722-43fe-a681-cadf5a2f1b3e' THEN '8'
  ELSE answer
END,
answer_alternatives = CASE id
  WHEN '0309b396-7ed1-4be1-9b48-12740d4a6526' THEN ARRAY['fourth']
  WHEN '079c0f67-539c-4448-8d7e-4a961b771d17' THEN ARRAY['2nd']
  WHEN '4a90d2f3-1632-4e92-9e33-dbb97bb4f84d' THEN ARRAY['2nd']
  WHEN '491cfd6d-c7ed-466f-8bc4-ab88e255030d' THEN ARRAY['one-half']
  WHEN 'f8773e45-8ecd-43be-8ece-75317b625efb' THEN ARRAY['2:45']
  WHEN '81f9b362-f8ba-4832-a4b3-946cc3cda1f5' THEN ARRAY['1.0']
  WHEN 'f58d63b2-2736-451b-94c0-4ffed14bc963' THEN ARRAY['13','17','19']
  WHEN 'e994b3f6-cc02-43ed-9a9a-242de24c5f37' THEN ARRAY['3','5','7']
  WHEN 'dc3fb8d9-f4ea-40e7-b477-8e9669b4ee08' THEN ARRAY['3/6']
  WHEN '372816e3-7d68-48c0-92f1-aa8501a3a336' THEN ARRAY['1/2']
  WHEN '18403496-aad2-484c-961f-bb9e7500e13d' THEN ARRAY['1/2']
  WHEN '270eb0fc-eaff-49af-ba7e-51eb941aeec5' THEN ARRAY['1/2']
  WHEN '861b8533-8095-46f9-b13a-2eb0628bf056' THEN ARRAY['2/5']
  WHEN '141e87d5-b1f4-46fe-a8c1-b4551579b2d7' THEN ARRAY['2.5','5/2']
  WHEN 'a6b500b3-efa0-49d2-8d39-c78b418d2ee1' THEN ARRAY['5/8']
  WHEN '6acd483e-3453-48ea-a44e-3dff8df2b19e' THEN ARRAY['3.5']
  WHEN '7a0f079b-5609-43ab-aae0-ccc135e8baf5' THEN ARRAY['3.5']
  WHEN 'cf16bd1c-8f1d-45bd-a5d3-916277217ae8' THEN ARRAY['0.5','50%']
  WHEN 'f8ee74e2-f29e-4bc3-9535-6272b9642611' THEN ARRAY['a number','unknown']
  WHEN '548685e8-12ae-4eaf-9f07-d61951760066' THEN ARRAY['y÷6']
  WHEN '89ee634a-8077-4a68-9c76-a80bd0cd71fd' THEN ARRAY['3']
  WHEN '85adee28-3d75-431d-9a9e-9d58a61cbe61' THEN ARRAY['40π cubic cm']
  WHEN 'dff7c6d0-65e5-4964-835f-ec84cd9dedf5' THEN ARRAY['individuals','items']
  WHEN 'ba0402dc-4d37-4838-9dff-3d95fe8fc902' THEN ARRAY['tuh']
  WHEN '98a94b6e-ce72-47c0-87e6-38212fb1b767' THEN ARRAY['yes']
  WHEN '10972b8e-4701-43f5-a940-74c8810e4ca9' THEN ARRAY['object']
  WHEN '858fc78a-7d43-4e5f-9389-86272d3eee97' THEN ARRAY['kuh']
  WHEN '98badb0a-78d0-43aa-b64e-69569f2f5ee5' THEN ARRAY['most important']
  WHEN 'b035f652-223c-4035-9f35-7d153e00ff55' THEN ARRAY['dying']
  WHEN '256f294c-464c-4e73-bdea-548bf9e2c436' THEN ARRAY['seldom']
  WHEN 'e44109c0-0de0-4acf-acd3-7b1b31064a1a' THEN ARRAY['a billion','a thousand']
  WHEN 'f544964b-3225-459c-a4a0-698bd830637b' THEN ARRAY['ill']
  WHEN 'c66c11e7-224c-4532-9b01-421a88306be7' THEN ARRAY['music','sugar']
  WHEN '16640543-5f8d-4350-b5aa-75eb902098c1' THEN ARRAY['complicated']
  WHEN 'c65bf416-4b50-49d4-b0b7-67ef7064de62' THEN ARRAY['responsible']
  WHEN 'c2c1a967-f795-499e-83de-f64464606ef5' THEN ARRAY['picture']
  WHEN 'd48f4072-505b-4abc-aa03-26a2cdf47f5a' THEN ARRAY['negative']
  WHEN '0d51a423-cc21-484e-b1c9-3814441c61a5' THEN ARRAY['textual evidence']
  WHEN 'd887eb99-870d-4a45-a36b-4f49200d7713' THEN ARRAY['diction']
  WHEN 'cd844ccc-54f9-4cd1-9cb0-f24023dd8f99' THEN ARRAY['power']
  WHEN '705b5349-2b7d-440f-a6e9-4dc05e4b251b' THEN ARRAY['parallel structure']
  WHEN 'f6805477-de6d-43b7-a634-865e1f62d363' THEN ARRAY['main idea-detail']
  WHEN '96155e43-5661-4781-9f97-8a86b6e30149' THEN ARRAY['eerie','unsettling']
  WHEN 'd6a91a8f-54cb-4121-83e8-4b9e0dfe49c8' THEN ARRAY['vague','false']
  WHEN '02ae032e-0671-406e-ac5a-5fb966285aac' THEN ARRAY['scientific','factual']
  WHEN 'c3c40274-b0f6-4124-bcd8-54ee5226300b' THEN ARRAY['goal','aim']
  WHEN 'cd06fb4d-d60c-4095-96db-430c1483b3d6' THEN ARRAY['experience','background']
  WHEN '63e5da77-7cab-4f08-9e57-afe4686d9d07' THEN ARRAY['starting point','assumption']
  WHEN 'fe932ce0-6ab5-44db-9861-620c962edc05' THEN ARRAY['foreboding','unease','danger']
  WHEN '4c830bbb-89dd-4d85-ab02-34d3d9c9f5b9' THEN ARRAY['context','nuance']
  WHEN 'b3688fbe-3f04-4c1f-8032-bea14082da97' THEN ARRAY['invalid','celebrity']
  WHEN 'b1a381b3-2fd4-4ada-b8eb-5ad4bcfaca25' THEN ARRAY['better','deeply']
  WHEN '2ca78431-faab-45f1-b5a3-26e12d7d49f6' THEN ARRAY['humorous']
  WHEN '66a6a6da-f326-472e-b17a-ba04a4ba5357' THEN ARRAY['oversimplification']
  WHEN '14f5cbbe-0b86-4735-b893-b94dd0379b21' THEN ARRAY['appeal to the masses']
  WHEN '317883dd-5e3b-4a97-b8d2-621f59d3e9f8' THEN ARRAY['post hoc']
  WHEN '5da47d0f-f60d-44d4-bf00-efafd1019a69' THEN ARRAY['burden of proof']
  WHEN '69b9b613-cdc2-4a9b-a7ae-37264c2ac7bb' THEN ARRAY['attitude']
  WHEN 'a44ee48e-d8ea-4679-913a-a4f5776889f1' THEN ARRAY['dual narrative']
  WHEN 'bdbaa101-6190-4c68-b0de-c1b123887826' THEN ARRAY['knife']
  WHEN 'f5984fbf-66b3-4eff-92d0-b125570c4278' THEN ARRAY['rock']
  WHEN 'd8989feb-7392-4d94-9715-8badaec695fa' THEN ARRAY['Sun']
  WHEN 'd650b19d-441a-4306-90b2-4b72e4689d70' THEN ARRAY['carnivore']
  WHEN '99c2afb3-9ba6-4279-8e59-b44ce6bca843' THEN ARRAY['spines']
  WHEN 'abdd1242-0b84-4d4f-afe1-3451dd98d40f' THEN ARRAY['sunlight']
  WHEN '047f28fe-6dfc-4593-836f-3778bde9d9c7' THEN ARRAY['saltmarsh']
  WHEN '7725935e-3dcf-4cce-adf2-644ce2bbccd2' THEN ARRAY['dog']
  WHEN '11b599ef-7c24-4f65-baf9-622601841e6a' THEN ARRAY['My']
  WHEN 'ed6329cc-4cc2-48cc-b358-28b04c49caf8' THEN ARRAY['announced','talked']
  WHEN 'f10e3b40-256e-4bc8-8e2f-6bf75afac269' THEN ARRAY['warm','beautiful','relaxing']
  WHEN 'b7893716-961f-45ee-bf20-7024c98010a4' THEN ARRAY['violent','destructive']
  WHEN '1d3124b3-4a95-47f9-9431-7f1b7a5374c3' THEN ARRAY['James''']
  WHEN 'c4223cf0-fafb-4839-8eac-050b15bfb6af' THEN ARRAY['opinion','viewpoint']
  WHEN '90286a70-d2ab-408a-a0d6-34fba1fdc64b' THEN ARRAY['start','front']
  WHEN '41b2b950-118b-4120-9876-8d989b34b14e' THEN ARRAY['debatable']
  WHEN 'd1466f15-8542-4f6c-9f1b-52be5f6a1652' THEN ARRAY['first']
  WHEN '026a18a9-49e7-4785-91d8-57c66164d398' THEN ARRAY['insertion']
  WHEN '6b366b39-90f6-4788-89d1-1cf6ea366e4e' THEN ARRAY['ellipses']
  WHEN 'd4e8cc10-e13c-4668-a07c-1ef75523753f' THEN ARRAY['stance']
  WHEN 'eb395d45-40ab-4177-8d80-b6419bb8b3c6' THEN ARRAY['uncertainty']
  WHEN '07fac153-a5ca-44d8-a4db-232eee0a15c5' THEN ARRAY['might']
  WHEN '3d9672d1-6c77-4352-ab46-e738e507a498' THEN ARRAY['may']
  WHEN '94bdcea3-c4b3-4ab4-aafc-d69ef253ed62' THEN ARRAY['claim']
  WHEN 'aea32277-00e2-4c11-847f-1adcf97ce8ff' THEN ARRAY['possibly']
  WHEN '29c41160-2fe3-4da0-b257-d96b1d75e7a5' THEN ARRAY['argument']
  WHEN '15c0b150-48ca-4de2-b3fa-96ce25912737' THEN ARRAY['possibly']
  WHEN 'ff397b83-8009-408d-b160-514339813efc' THEN ARRAY['editing']
  WHEN '214c7550-8863-405e-b3a6-ccce14618b79' THEN ARRAY['describes']
  WHEN '3149a82c-206e-4a70-accd-7a830488b837' THEN ARRAY['sweeping']
  WHEN '25770100-ec4d-483f-a0e2-051a81e6350b' THEN ARRAY['perspective']
  WHEN '715f803e-cddb-48a8-a89c-1f6a954c34e4' THEN ARRAY['might']
  WHEN 'ae327cc5-2267-4fad-bd01-068ac2632014' THEN ARRAY['opposing views']
  WHEN '0b888d79-98b5-4519-a2e6-b6f64f1ce257' THEN ARRAY['8']
  WHEN 'a32bcd99-9436-41d9-9fa6-b8babeba512a' THEN ARRAY['"Python"']
  WHEN '31b0099c-48ea-43b7-8cf2-98cc010ba959' THEN ARRAY['10']
  WHEN 'a5ba1b22-01bc-44dc-a8fc-758b09ac8d1c' THEN ARRAY['"dog"']
  WHEN 'a0bfd9ba-abe1-4f95-b787-5106ee0bc417' THEN ARRAY['11']
  WHEN '48405a50-f86d-4310-a566-81ba903ec8ee' THEN ARRAY['"Paris"']
  WHEN '42e3bd71-79a8-44f7-ae36-0e3c6bb40e6f' THEN ARRAY['n²/2']
  WHEN '5ababa75-499c-4286-8f91-00661889ad02' THEN ARRAY['log₂(1000)']
  WHEN '13dc7d8f-4b33-4224-8cb7-3dbf51ab31fb' THEN ARRAY['10⁶']
  WHEN 'bfdd10a4-966b-4afa-b52f-b9a1f7caaa46' THEN ARRAY['log₂(1024)']
  WHEN 'd31150a7-4cca-467c-84e4-78bea646891d' THEN ARRAY['n']
  WHEN '1c58e99d-8238-4751-a5c9-ccfc3a91270e' THEN ARRAY['10⁶/(log₂10⁶)']
  WHEN 'fe535bf7-ce79-4efc-8c27-ac6ee0c5ed86' THEN ARRAY['10 × 100']
  WHEN '40a731f2-c150-458d-a906-9aff1b7d17b1' THEN ARRAY['minimal','small']
  WHEN 'c58b73e3-5632-4555-8d1f-162a33574a26' THEN ARRAY['[2, 6, 8, 4]']
  WHEN '66e1f0a6-3fde-47d2-857c-fbcbc87893c8' THEN ARRAY['n']
  WHEN '1b55fd00-e2c0-4b42-969d-b6daf53a191d' THEN ARRAY['10⁶']
  WHEN 'ba2530a7-ab1e-4991-8dea-67ed66826d33' THEN ARRAY['10000 × log₂(10000)','10000 × 13.2']
  WHEN '5518e29e-b9df-448d-aa00-d552daf2c54f' THEN ARRAY['1']
  WHEN 'c7fdf576-f722-43fe-a681-cadf5a2f1b3e' THEN ARRAY['log₂(256)']
  ELSE answer_alternatives
END
WHERE id IN (
  '0309b396-7ed1-4be1-9b48-12740d4a6526','079c0f67-539c-4448-8d7e-4a961b771d17',
  '4a90d2f3-1632-4e92-9e33-dbb97bb4f84d','491cfd6d-c7ed-466f-8bc4-ab88e255030d',
  'f8773e45-8ecd-43be-8ece-75317b625efb','81f9b362-f8ba-4832-a4b3-946cc3cda1f5',
  'f58d63b2-2736-451b-94c0-4ffed14bc963','e994b3f6-cc02-43ed-9a9a-242de24c5f37',
  'dc3fb8d9-f4ea-40e7-b477-8e9669b4ee08','372816e3-7d68-48c0-92f1-aa8501a3a336',
  '18403496-aad2-484c-961f-bb9e7500e13d','270eb0fc-eaff-49af-ba7e-51eb941aeec5',
  '861b8533-8095-46f9-b13a-2eb0628bf056','141e87d5-b1f4-46fe-a8c1-b4551579b2d7',
  'a6b500b3-efa0-49d2-8d39-c78b418d2ee1','6acd483e-3453-48ea-a44e-3dff8df2b19e',
  '7a0f079b-5609-43ab-aae0-ccc135e8baf5','cf16bd1c-8f1d-45bd-a5d3-916277217ae8',
  'f8ee74e2-f29e-4bc3-9535-6272b9642611','548685e8-12ae-4eaf-9f07-d61951760066',
  '89ee634a-8077-4a68-9c76-a80bd0cd71fd','85adee28-3d75-431d-9a9e-9d58a61cbe61',
  'dff7c6d0-65e5-4964-835f-ec84cd9dedf5','ba0402dc-4d37-4838-9dff-3d95fe8fc902',
  '98a94b6e-ce72-47c0-87e6-38212fb1b767','10972b8e-4701-43f5-a940-74c8810e4ca9',
  '858fc78a-7d43-4e5f-9389-86272d3eee97','98badb0a-78d0-43aa-b64e-69569f2f5ee5',
  'b035f652-223c-4035-9f35-7d153e00ff55','256f294c-464c-4e73-bdea-548bf9e2c436',
  'e44109c0-0de0-4acf-acd3-7b1b31064a1a','f544964b-3225-459c-a4a0-698bd830637b',
  'c66c11e7-224c-4532-9b01-421a88306be7','16640543-5f8d-4350-b5aa-75eb902098c1',
  'c65bf416-4b50-49d4-b0b7-67ef7064de62','c2c1a967-f795-499e-83de-f64464606ef5',
  'd48f4072-505b-4abc-aa03-26a2cdf47f5a','0d51a423-cc21-484e-b1c9-3814441c61a5',
  'd887eb99-870d-4a45-a36b-4f49200d7713','cd844ccc-54f9-4cd1-9cb0-f24023dd8f99',
  '705b5349-2b7d-440f-a6e9-4dc05e4b251b','f6805477-de6d-43b7-a634-865e1f62d363',
  '96155e43-5661-4781-9f97-8a86b6e30149','d6a91a8f-54cb-4121-83e8-4b9e0dfe49c8',
  '02ae032e-0671-406e-ac5a-5fb966285aac','c3c40274-b0f6-4124-bcd8-54ee5226300b',
  'cd06fb4d-d60c-4095-96db-430c1483b3d6','63e5da77-7cab-4f08-9e57-afe4686d9d07',
  'fe932ce0-6ab5-44db-9861-620c962edc05','4c830bbb-89dd-4d85-ab02-34d3d9c9f5b9',
  'b3688fbe-3f04-4c1f-8032-bea14082da97','b1a381b3-2fd4-4ada-b8eb-5ad4bcfaca25',
  '2ca78431-faab-45f1-b5a3-26e12d7d49f6','66a6a6da-f326-472e-b17a-ba04a4ba5357',
  '14f5cbbe-0b86-4735-b893-b94dd0379b21','317883dd-5e3b-4a97-b8d2-621f59d3e9f8',
  '5da47d0f-f60d-44d4-bf00-efafd1019a69','69b9b613-cdc2-4a9b-a7ae-37264c2ac7bb',
  'a44ee48e-d8ea-4679-913a-a4f5776889f1','bdbaa101-6190-4c68-b0de-c1b123887826',
  'f5984fbf-66b3-4eff-92d0-b125570c4278','d8989feb-7392-4d94-9715-8badaec695fa',
  'd650b19d-441a-4306-90b2-4b72e4689d70','99c2afb3-9ba6-4279-8e59-b44ce6bca843',
  'abdd1242-0b84-4d4f-afe1-3451dd98d40f','047f28fe-6dfc-4593-836f-3778bde9d9c7',
  '7725935e-3dcf-4cce-adf2-644ce2bbccd2','11b599ef-7c24-4f65-baf9-622601841e6a',
  'ed6329cc-4cc2-48cc-b358-28b04c49caf8','f10e3b40-256e-4bc8-8e2f-6bf75afac269',
  'b7893716-961f-45ee-bf20-7024c98010a4','1d3124b3-4a95-47f9-9431-7f1b7a5374c3',
  'c4223cf0-fafb-4839-8eac-050b15bfb6af','90286a70-d2ab-408a-a0d6-34fba1fdc64b',
  '41b2b950-118b-4120-9876-8d989b34b14e','d1466f15-8542-4f6c-9f1b-52be5f6a1652',
  '026a18a9-49e7-4785-91d8-57c66164d398','6b366b39-90f6-4788-89d1-1cf6ea366e4e',
  'd4e8cc10-e13c-4668-a07c-1ef75523753f','eb395d45-40ab-4177-8d80-b6419bb8b3c6',
  '07fac153-a5ca-44d8-a4db-232eee0a15c5','3d9672d1-6c77-4352-ab46-e738e507a498',
  '94bdcea3-c4b3-4ab4-aafc-d69ef253ed62','aea32277-00e2-4c11-847f-1adcf97ce8ff',
  '29c41160-2fe3-4da0-b257-d96b1d75e7a5','15c0b150-48ca-4de2-b3fa-96ce25912737',
  'ff397b83-8009-408d-b160-514339813efc','214c7550-8863-405e-b3a6-ccce14618b79',
  '3149a82c-206e-4a70-accd-7a830488b837','25770100-ec4d-483f-a0e2-051a81e6350b',
  '715f803e-cddb-48a8-a89c-1f6a954c34e4','ae327cc5-2267-4fad-bd01-068ac2632014',
  '0b888d79-98b5-4519-a2e6-b6f64f1ce257','a32bcd99-9436-41d9-9fa6-b8babeba512a',
  '31b0099c-48ea-43b7-8cf2-98cc010ba959','a5ba1b22-01bc-44dc-a8fc-758b09ac8d1c',
  'a0bfd9ba-abe1-4f95-b787-5106ee0bc417','48405a50-f86d-4310-a566-81ba903ec8ee',
  '42e3bd71-79a8-44f7-ae36-0e3c6bb40e6f','5ababa75-499c-4286-8f91-00661889ad02',
  '13dc7d8f-4b33-4224-8cb7-3dbf51ab31fb','bfdd10a4-966b-4afa-b52f-b9a1f7caaa46',
  'd31150a7-4cca-467c-84e4-78bea646891d','1c58e99d-8238-4751-a5c9-ccfc3a91270e',
  'fe535bf7-ce79-4efc-8c27-ac6ee0c5ed86','40a731f2-c150-458d-a906-9aff1b7d17b1',
  'c58b73e3-5632-4555-8d1f-162a33574a26','66e1f0a6-3fde-47d2-857c-fbcbc87893c8',
  '1b55fd00-e2c0-4b42-969d-b6daf53a191d','ba2530a7-ab1e-4991-8dea-67ed66826d33',
  '5518e29e-b9df-448d-aa00-d552daf2c54f','c7fdf576-f722-43fe-a681-cadf5a2f1b3e'
);
