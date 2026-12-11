-- Original beginner curricula for TalkCyber360 Academy.
-- Run schema.sql first. This seed is safe to re-run and does not replace staff edits.

insert into public.courses (
  course_code, course_name, description, level, estimated_hours, thumbnail_url
)
values
  ('TC360-101', 'Introduction to Cybersecurity',
   'Build a clear foundation in digital safety: what security protects, how to recognize common risks, and how to respond responsibly.',
   'Beginner', 8, '/assets/courses/intro-cybersecurity.svg'),
  ('TC360-102', 'Introduction to Computer Networking',
   'Learn how devices connect, how data travels, and how home and small-office networks are organized and troubleshot.',
   'Beginner', 8, '/assets/courses/intro-networking.svg'),
  ('TC360-201', 'Ethical Hacking Foundations',
   'Understand security testing ethics, written permission, scope, and how responsible testing supports better defenses.',
   'Beginner', 5, '/assets/courses/cyber-pathways.svg'),
  ('TC360-202', 'Penetration Testing Foundations',
   'Explore the authorized assessment lifecycle, evidence handling, risk communication, and remediation follow-up.',
   'Beginner', 6, '/assets/courses/cyber-pathways.svg'),
  ('TC360-203', 'Network Security Foundations',
   'Learn the defensive principles behind secure network boundaries, access control, monitoring, and resilience.',
   'Beginner', 6, '/assets/courses/cyber-pathways.svg'),
  ('TC360-204', 'Cybersecurity Analyst Foundations',
   'Practice an analyst mindset: understand alerts, organize evidence, prioritize risk, and communicate incidents clearly.',
   'Beginner', 6, '/assets/courses/cyber-pathways.svg'),
  ('TC360-205', 'Web and Mobile App Security',
   'Study secure design basics for web and mobile applications, including identity, data handling, and privacy.',
   'Beginner', 6, '/assets/courses/cyber-pathways.svg'),
  ('TC360-206', 'CTF and Hands-on Labs',
   'Build problem-solving habits in instructor-approved, isolated learning labs and beginner capture-the-flag challenges.',
   'Beginner', 5, '/assets/courses/cyber-pathways.svg'),
  ('TC360-207', 'Governance, Risk and Compliance (GRC)',
   'Learn how policies, risk decisions, evidence, and control reviews help organizations protect information.',
   'Beginner', 5, '/assets/courses/cyber-pathways.svg'),
  ('TC360-208', 'Cloud Security Foundations',
   'Understand cloud responsibility, identity, data protection, and monitoring before moving into provider-specific tools.',
   'Beginner', 6, '/assets/courses/cyber-pathways.svg')
on conflict (course_code) do nothing;

with course_pricing_seed(course_code, duration_months, price_usd, certification_exam) as (
  values
    ('TC360-201', 3, 60, null),
    ('TC360-201', 6, 120, null),
    ('TC360-202', 3, 60, null),
    ('TC360-202', 6, 120, null),
    ('TC360-203', 3, 60, null),
    ('TC360-203', 6, 120, null),
    ('TC360-204', 3, 60, null),
    ('TC360-204', 6, 120, null),
    ('TC360-205', 3, 60, null),
    ('TC360-205', 6, 120, null),
    ('TC360-206', 3, 60, null),
    ('TC360-206', 6, 120, null),
    ('TC360-207', 3, 60, null),
    ('TC360-207', 6, 120, null),
    ('TC360-208', 6, 3000, 'AWS Cloud certification exam')
)
insert into public.course_pricing (course_id, duration_months, price_usd, certification_exam)
select course.id, pricing.duration_months, pricing.price_usd, pricing.certification_exam
from course_pricing_seed pricing
join public.courses course on course.course_code = pricing.course_code
on conflict (course_id, duration_months) do nothing;

with module_seed(course_code, sort_order, title, description) as (
  values
    ('TC360-101', 0, 'Welcome to the Cyber World', 'Identify the people, information, devices, and services cybersecurity helps protect.'),
    ('TC360-101', 1, 'Threats, Risks and Safety Habits', 'Learn beginner-friendly security vocabulary and recognize common social and technical risks.'),
    ('TC360-101', 2, 'Protect Accounts and Devices', 'Practice everyday safeguards for accounts, devices, software, and personal information.'),
    ('TC360-101', 3, 'Respond Responsibly and Explore Careers', 'Learn safe first-response steps, professional ethics, and entry-level cybersecurity career paths.'),
    ('TC360-102', 0, 'How Networks Move Data', 'Understand connected devices, links, packets, and the purpose of communication protocols.'),
    ('TC360-102', 1, 'Network Models and Devices', 'Meet switches, routers, access points, and the layered models used to describe communication.'),
    ('TC360-102', 2, 'Addresses and Name Services', 'Explore MAC and IP addresses, private IPv4 ranges, DNS, and DHCP at a practical level.'),
    ('TC360-102', 3, 'Build and Troubleshoot a Small Network', 'Map a small network and use a calm, step-by-step method to diagnose connectivity symptoms.'),
    ('TC360-201', 0, 'Ethics, Permission and Scope', 'Define authorization, ownership, scope, and stop conditions before any security assessment.'),
    ('TC360-201', 1, 'How Responsible Assessments Work', 'Explore a high-level assessment lifecycle, evidence care, reporting, and remediation validation.'),
    ('TC360-202', 0, 'Planning an Authorized Assessment', 'Translate written authorization into a bounded plan, schedule, contacts, and safety checks.'),
    ('TC360-202', 1, 'Evidence, Reporting and Retesting', 'Turn observations into clear findings and support owners as they reduce risk.'),
    ('TC360-203', 0, 'Network Boundaries and Access', 'Understand segmentation, least privilege, secure configuration, and defense in depth.'),
    ('TC360-203', 1, 'Monitoring and Resilient Operations', 'Learn what defenders monitor and how preparation supports reliable response and recovery.'),
    ('TC360-204', 0, 'Analyst Thinking and Alert Triage', 'Sort incoming alerts by context, impact, confidence, and urgency without jumping to conclusions.'),
    ('TC360-204', 1, 'Incident Notes and Communication', 'Create useful timelines, preserve approved evidence, and communicate next steps clearly.'),
    ('TC360-205', 0, 'Trust Boundaries in Applications', 'Recognize where data enters an application and why identity and authorization must be designed carefully.'),
    ('TC360-205', 1, 'Safer Data and Mobile Experiences', 'Apply privacy-aware data handling and secure development principles across web and mobile products.'),
    ('TC360-206', 0, 'A Safe CTF Learning Space', 'Set up learning expectations: use only the assigned challenge environment and respect its scope.'),
    ('TC360-206', 1, 'Think, Record and Explain', 'Build a repeatable learning loop based on hints, notes, reflection, and clear write-ups.'),
    ('TC360-207', 0, 'Risk, Policy and Ownership', 'Connect business goals to information risks, accountable owners, and practical policies.'),
    ('TC360-207', 1, 'Controls, Evidence and Improvement', 'Understand control objectives, evidence quality, review cycles, and corrective actions.'),
    ('TC360-208', 0, 'Cloud Responsibility and Identity', 'Learn the shared-responsibility concept and why identity is central to cloud security.'),
    ('TC360-208', 1, 'Protect Cloud Data and Services', 'Explore secure defaults, data protection, monitoring, and resilient cloud operations.')
)
insert into public.course_modules (course_id, title, description, sort_order)
select course.id, module_seed.title, module_seed.description, module_seed.sort_order
from module_seed
join public.courses course on course.course_code = module_seed.course_code
where not exists (
  select 1
  from public.course_modules existing
  where existing.course_id = course.id
    and existing.sort_order = module_seed.sort_order
);

with lesson_seed(course_code, module_order, sort_order, title, content, resource_url) as (
  values
    ('TC360-101', 0, 0, 'What Does Cybersecurity Protect?',
     $lesson$Cybersecurity is the practice of protecting people, information, devices, and digital services from harm or unwanted access. It matters at home, at school, at work, and anywhere people use connected technology.

Think of a school learning portal. It has student accounts, personal information, course materials, and services that need to be available for lessons. Security is not only about computers: clear processes and informed people matter too.

Try it: List three digital things you use every week. For each one, name the information it holds and one person or group who should be allowed to access it.$lesson$,
     'https://www.cisa.gov/secure-our-world'),
    ('TC360-101', 0, 1, 'The CIA Triad: Three Security Goals',
     $lesson$Confidentiality means information is seen only by people who are allowed to see it. Integrity means information stays accurate and changes are authorized. Availability means people can use information and services when they need them.

These goals help explain why a security decision has trade-offs. A strong access check can improve confidentiality, while backups and recovery plans support availability. Change approvals and version history can help protect integrity.

Try it: For an online class, give one example of a confidentiality failure, an integrity failure, and an availability failure. Describe the impact without naming real people or accounts.$lesson$,
     'https://www.nist.gov/cyberframework'),
    ('TC360-101', 1, 0, 'Threat, Vulnerability, Risk and Control',
     $lesson$A threat is something that could cause harm. A vulnerability is a weakness that could be used or triggered. Risk describes the chance and impact of harm in a particular situation. A control is a safeguard that lowers the likelihood or impact.

Example: a lost laptop is a possible threat; unprotected files may be a weakness; exposure of student records is a potential impact; device encryption and a reporting process are controls. Risk depends on context, so teams prioritize rather than trying to eliminate every imaginable possibility.

Try it: Choose a fictional school device and identify one threat, one weakness, one possible impact, and one practical control.$lesson$,
     'https://www.nist.gov/cyberframework'),
    ('TC360-101', 1, 1, 'Recognize Common Online Risks',
     $lesson$Phishing messages try to persuade someone to reveal information, open an unexpected file, or visit a misleading sign-in page. Malware is software intended to perform unwanted actions. Account misuse can also happen when passwords are reused or devices are left unlocked.

Pause when a message creates urgency, asks for secrets, or seems out of character. Verify important requests through a separate trusted channel. Report suspicious messages using your school or organization's process; do not forward them to classmates as a warning.

This lesson is about recognition and reporting, not interacting with suspicious links or files.$lesson$,
     'https://www.cisa.gov/secure-our-world'),
    ('TC360-101', 2, 0, 'Passphrases and Multi-Factor Authentication',
     $lesson$Use a long, unique passphrase for each important account. A password manager can help create and store different passwords, so one exposed password does not unlock several services. Never share sign-in codes or approve a login request you did not start.

Multi-factor authentication adds another proof of identity, such as an authenticator app or security key. It reduces risk when a password is guessed or exposed, but it does not make an account invulnerable. Keep recovery options current and follow your institution's guidance.

Try it: Review the security settings of a practice account you own. Turn on an available second factor and save recovery information safely.$lesson$,
     'https://www.cisa.gov/secure-our-world'),
    ('TC360-101', 2, 1, 'Updates, Backups and Least Privilege',
     $lesson$Updates repair known problems and improve software. Install them through the device's normal update process and restart when required. Backups help recover important files after accidental deletion, device failure, or a security incident; test that you can restore a file.

Least privilege means using only the access needed for a task. Use a standard account for everyday work when possible, and ask an administrator for approved changes rather than bypassing safeguards.

Try it: Make a short monthly device-care checklist: updates, backup check, screen lock, and review of apps you still use.$lesson$,
     'https://www.cisa.gov/secure-our-world'),
    ('TC360-101', 3, 0, 'What to Do When Something Seems Wrong',
     $lesson$If you suspect an account or device is compromised, stop using it for sensitive work and contact the service desk, instructor, or designated security contact using a trusted route. Follow their instructions. Do not delete messages, wipe a device, or investigate beyond your role; those actions can remove useful evidence or make recovery harder.

Write down the time, the device or account involved, what you noticed, and actions already taken. Keep the notes factual and share them only with the people responsible for response.

In a classroom exercise, use a fictional scenario and the reporting route provided by your instructor.$lesson$,
     'https://www.cisa.gov/secure-our-world'),
    ('TC360-101', 3, 1, 'Cybersecurity Careers and Professional Ethics',
     $lesson$Cybersecurity teams include analysts, security engineers, governance and risk specialists, incident responders, educators, auditors, and application-security professionals. Beginners can build foundations through networking, operating systems, communication, and careful note-taking.

Professional ethics start with permission. Work only on systems and data you own or have explicit written authorization to assess. Stay within the approved scope, protect private information, stop when something unexpected occurs, and report findings through the agreed channel.

Try it: Pick one career path and write down two skills you want to practice and one safe, instructor-approved way to practice them.$lesson$,
     'https://www.nist.gov/cyberframework'),
    ('TC360-102', 0, 0, 'A Network Is Devices Communicating',
     $lesson$A computer network is a group of devices that exchange information over wired or wireless links. Your laptop, a wireless access point, a router, and an online learning service may all take part when you open a course page.

Devices follow agreed rules called protocols. Information is split into smaller pieces called packets so networks can move it efficiently. Each packet carries addressing and delivery information; the receiving system reassembles the data.

Try it: Draw your own route from a phone to a learning website. Include the phone, home access point, router, internet service, and remote service. The real path may contain more equipment.$lesson$,
     'https://www.cloudflare.com/learning/network-layer/what-is-a-computer-network/'),
    ('TC360-102', 0, 1, 'Local Networks and the Internet',
     $lesson$A local area network, or LAN, connects devices in a limited place such as a home, classroom, or office. A wide area network connects locations across larger distances. The internet is a global network of many networks that exchange traffic using shared standards.

A device may communicate with a nearby printer over a LAN and reach a remote website through a router and an internet provider. These are different destinations, but the basic idea is the same: devices need a path and compatible communication rules.

Try it: Identify two devices on a network you are authorized to observe. Note whether each uses Wi-Fi or a cable; do not inspect other people's traffic.$lesson$,
     null),
    ('TC360-102', 1, 0, 'Switches, Routers and Access Points',
     $lesson$A switch connects devices inside many wired local networks and forwards traffic toward the intended local destination. A router connects different networks and helps choose where traffic should go next. A wireless access point lets Wi-Fi devices join a network.

Some home internet boxes combine router, switch, and wireless access point functions in one device. The labels describe jobs, not necessarily separate physical boxes. Network diagrams help show which devices provide which services.

Try it: Look at a simple home-network diagram and label the router, access point, and end devices.$lesson$,
     null),
    ('TC360-102', 1, 1, 'Layers Help Explain Communication',
     $lesson$Layered models make networking easier to learn by grouping related responsibilities. The TCP/IP model describes broad layers such as applications, transport, internet, and link. The OSI model uses seven teaching layers to discuss functions in more detail.

An application such as a browser uses transport and network services beneath it. The models are maps for learning and troubleshooting; real implementations do not always fit a diagram perfectly.

Try it: When a web page will not load, name one question you could ask about the application and one about the network path.$lesson$,
     null),
    ('TC360-102', 2, 0, 'MAC Addresses and IP Addresses',
     $lesson$A network interface uses a link-layer address, commonly called a MAC address, for communication on its local network. An IP address helps identify a device interface and route traffic between networks. These addresses serve different purposes and can change depending on the device and network.

Private IPv4 address ranges are reserved for use inside private networks. A home router commonly assigns private addresses to household devices and performs routing between the home network and the internet. Do not share screenshots containing your personal network details publicly.

Try it: Compare the purpose of a local link address with the purpose of an IP address using your own words.$lesson$,
     'https://www.rfc-editor.org/rfc/rfc1918'),
    ('TC360-102', 2, 1, 'DNS and DHCP',
     $lesson$The Domain Name System, or DNS, helps translate a human-friendly name into information computers use to connect to a service. Dynamic Host Configuration Protocol, or DHCP, can automatically provide devices with network settings such as an IP address, gateway, and DNS server.

If a device has no suitable address or cannot resolve a name, a connection may fail even when Wi-Fi appears connected. These services explain common symptoms; a beginner should record the symptom and ask an administrator before changing shared network settings.

Try it: Describe why a person can remember a website name more easily than a numerical address.$lesson$,
     null),
    ('TC360-102', 3, 0, 'Map a Small Network',
     $lesson$Start with the goal: which authorized devices need to communicate? Draw the internet connection, router, access point, computers, and any shared printer or server. Label wired and wireless links, and mark which devices are managed by the organization.

A diagram is useful even if it is not technically perfect. Include a date and a legend, and avoid publishing sensitive network names or addresses. Keep diagrams in an approved location and update them when equipment changes.

Try it: Create a fictional three-device home network diagram and explain where the router belongs.$lesson$,
     null),
    ('TC360-102', 3, 1, 'Troubleshoot One Layer at a Time',
     $lesson$Write down the exact symptom, when it began, and whether it affects one device or several. Check simple approved causes first: power, cable connection, Wi-Fi association, and whether the service is known to be available. Change one thing at a time and note the result.

Do not reset shared equipment or alter school network settings without permission. If the issue continues, give the administrator your notes and the device name. A careful description often saves more time than random changes.

Try it: For a fictional "course page will not open" report, list three safe questions you would ask before troubleshooting.$lesson$,
     'https://www.cloudflare.com/learning/network-layer/what-is-a-computer-network/'),
    ('TC360-201', 0, 0, 'Permission Is the First Tool',
     $lesson$Ethical security work begins with written permission from the system owner. Permission should identify the systems, people, dates, allowed activities, data-handling rules, emergency contacts, and actions that are out of scope. A verbal invitation is not a substitute for an approved engagement.

If you do not have clear authorization, do not test the system. Ask for clarification through the responsible contact. This rule protects users, organizations, and learners.$lesson$,
     'https://csrc.nist.gov/pubs/sp/800/115/final'),
    ('TC360-201', 0, 1, 'Scope, Safety and Stop Conditions',
     $lesson$Scope is the boundary of an approved assessment. It can name allowed assets and explicitly excluded systems. A stop condition tells the team when to pause, such as unexpected sensitive data, service instability, or uncertainty about ownership.

Learners should use only instructor-provided practice environments. Never use public systems, another student's account, or real personal data as a target. If a lab behaves unexpectedly, stop and tell the instructor.$lesson$,
     null),
    ('TC360-201', 1, 0, 'A Responsible Assessment Lifecycle',
     $lesson$At a high level, an authorized assessment moves through planning, agreed testing, evidence review, reporting, and follow-up. The exact process depends on the organization's rules. Clear communication and careful limits matter at every stage.

This course introduces professional practice, not instructions for breaking into systems. Practical exercises must be isolated, approved labs with written scope and instructor oversight.$lesson$,
     'https://csrc.nist.gov/pubs/sp/800/115/final'),
    ('TC360-201', 1, 1, 'Handle Findings with Care',
     $lesson$A useful finding explains the affected asset, observed condition, business impact, evidence collected within scope, and a practical next step. Avoid collecting more data than needed. Store approved notes securely and report them only to the named contact.

Responsible work focuses on helping the owner reduce risk. Do not publish private details or test further after the approved work ends.$lesson$,
     null),
    ('TC360-202', 0, 0, 'Turn Authorization into a Plan',
     $lesson$Before an assessment begins, confirm the owner, written authorization, approved scope, schedule, contacts, safety limits, and reporting expectations. Use a checklist so the team can verify these details rather than relying on memory.

If scope or ownership is uncertain, pause and ask. Do not infer permission from a system being publicly reachable.$lesson$,
     'https://csrc.nist.gov/pubs/sp/800/115/final'),
    ('TC360-202', 0, 1, 'Protect People and Services',
     $lesson$Good assessment planning considers service availability, privacy, and the people who depend on the system. The engagement plan should identify actions that require extra approval and a safe way to stop work.

For Academy exercises, use only the supplied offline or isolated lab. Do not scan or test public IP addresses, school systems, or third-party services.$lesson$,
     null),
    ('TC360-202', 1, 0, 'Write Clear, Useful Findings',
     $lesson$A finding should be understandable to both technical staff and decision-makers. Describe what was observed, why it matters, how confident you are, and what the owner can do next. Separate verified facts from assumptions.

Use fictional examples in coursework and remove secrets or personal data from reports.$lesson$,
     null),
    ('TC360-202', 1, 1, 'Retest and Close the Loop',
     $lesson$After an owner makes a change, confirm only the agreed outcome and document the result. A retest checks whether the reported risk was reduced; it is not permission to expand the original assessment.

Close out by returning or securely deleting working materials according to the engagement rules, sharing the final report with the right people, and recording lessons learned.$lesson$,
     'https://csrc.nist.gov/pubs/sp/800/115/final'),
    ('TC360-203', 0, 0, 'Boundaries and Segmentation',
     $lesson$Network segmentation separates systems by role or sensitivity so that access can be limited. A student Wi-Fi network, staff network, and public guest network may have different needs and controls.

Segmentation is planned by authorized administrators. Learners can study diagrams and policy examples, but must not change or probe live networks without explicit permission.$lesson$,
     'https://www.nist.gov/cyberframework'),
    ('TC360-203', 0, 1, 'Access Control and Defense in Depth',
     $lesson$Access control answers who can use a resource and what actions are allowed. Least privilege grants only the access needed. Defense in depth uses multiple safeguards, such as identity checks, secure configuration, backups, and monitoring, so one failure does not decide everything.

Try it: For a fictional shared classroom server, name one access rule and one additional safeguard.$lesson$,
     null),
    ('TC360-203', 1, 0, 'Monitoring for Useful Signals',
     $lesson$Monitoring collects operational and security events so an authorized team can notice unusual changes. Useful monitoring is purposeful: teams decide what to record, who can view it, how long to keep it, and how to respond.

Logs can contain sensitive information. Do not collect or inspect traffic outside your role. In exercises, work only with instructor-provided sample logs.$lesson$,
     null),
    ('TC360-203', 1, 1, 'Resilience and Recovery',
     $lesson$Resilient networks are designed to continue important work or recover safely after a failure. Backups, documented configurations, tested recovery plans, and clear escalation routes all contribute.

A plan is only useful if people can follow it. Review it with the responsible team and test recovery in an approved environment.$lesson$,
     'https://www.nist.gov/cyberframework'),
    ('TC360-204', 0, 0, 'Triage with Context',
     $lesson$An alert is a signal to review, not proof that an incident occurred. Analysts check the source, time, affected asset, expected activity, and possible impact using approved tools and procedures.

Prioritize by urgency and confidence. If the evidence is unclear, record what is known and ask for help rather than guessing.$lesson$,
     'https://www.nist.gov/cyberframework'),
    ('TC360-204', 0, 1, 'Separate Facts from Assumptions',
     $lesson$Good triage notes distinguish observations from interpretations. "The account had three failed sign-in events at 09:14" is an observation; "the account is compromised" is a conclusion that needs more evidence.

Use fictional sample events for practice. Never attempt to access a real user's account to confirm an alert.$lesson$,
     null),
    ('TC360-204', 1, 0, 'Build a Simple Incident Timeline',
     $lesson$A timeline puts approved observations in time order and records their source. Include timestamps with a timezone, the system or account involved, and the action taken by the response team.

Keep the timeline factual, concise, and stored in the approved case system. Do not include passwords, authentication codes, or unrelated personal information.$lesson$,
     null),
    ('TC360-204', 1, 1, 'Communicate the Next Step',
     $lesson$A useful update states what happened, what is affected, what has been verified, what remains uncertain, and who owns the next action. Use the organization's escalation route and audience-appropriate language.

Analysts protect confidentiality too. Share incident information only with authorized responders and the people who need it.$lesson$,
     'https://www.nist.gov/cyberframework'),
    ('TC360-205', 0, 0, 'Find Trust Boundaries',
     $lesson$A trust boundary is a point where data or requests cross between people, devices, services, or parts of an application. Designers ask what is entering, who sent it, and which checks must happen before it is used.

This is a design concept, not a guide to attacking a website. Use diagrams and intentionally vulnerable training apps only when assigned by an instructor.$lesson$,
     'https://owasp.org/www-project-top-ten/'),
    ('TC360-205', 0, 1, 'Identity, Authentication and Authorization',
     $lesson$Authentication checks who a user is. Authorization decides what that user may do. A safe design checks permissions on every protected action and avoids treating a hidden button as an access control.

Use fictional user stories to practice: a learner may view their own grades, while an instructor may grade assigned work. Discuss how the application should enforce the difference.$lesson$,
     null),
    ('TC360-205', 1, 0, 'Collect and Protect Only Needed Data',
     $lesson$Privacy-aware applications collect only the data they need, explain why it is used, limit access, and follow a retention plan. Sensitive information should not be placed in logs, analytics, or screenshots without an approved reason.

Mobile apps should also consider device permissions, local storage, and clear user choices. Design for privacy before release rather than adding it at the end.$lesson$,
     null),
    ('TC360-205', 1, 1, 'Build Security into the Development Cycle',
     $lesson$Secure development includes reviewing requirements, using supported libraries, testing expected behavior, checking changes, and planning updates. Teams should have a way to receive and respond to vulnerability reports.

For further reading, use the public OWASP project as a reference. Academy practice stays within instructor-approved labs and does not target real services.$lesson$,
     'https://owasp.org/www-project-top-ten/'),
    ('TC360-206', 0, 0, 'Use an Approved Challenge Environment',
     $lesson$Capture-the-flag activities teach concepts through intentionally prepared puzzles. A challenge platform provides the target and rules. Read the rules first and work only inside the assigned environment.

Do not point tools at unrelated websites, networks, or other participants. If a challenge seems to leave its intended scope, stop and ask the instructor.$lesson$,
     'https://picoctf.org/'),
    ('TC360-206', 0, 1, 'Choose a Learning Goal',
     $lesson$Before starting a challenge, name the concept you are practicing and the allowed resources. Break the task into questions, use hints when needed, and keep a note of what you tried and learned.

Progress is measured by understanding and safe practice, not by speed or by affecting real systems.$lesson$,
     null),
    ('TC360-206', 1, 0, 'Keep a Useful Challenge Journal',
     $lesson$Record the challenge name, learning objective, hints used, observations, and the idea that helped you progress. Do not include secrets from unrelated accounts or information about other participants.

A journal helps you notice patterns and ask better questions. Use it to explain the concept in your own words after finishing a challenge.$lesson$,
     null),
    ('TC360-206', 1, 1, 'Write a Safe Learning Reflection',
     $lesson$A good reflection explains the challenge goal, the concept learned, where you got stuck, and how you would approach a similar authorized exercise. Keep the write-up within platform rules and avoid exposing live service details.

Practice sharing explanations with classmates without sharing account credentials or private challenge data.$lesson$,
     'https://picoctf.org/'),
    ('TC360-207', 0, 0, 'Risk Belongs to the Organization',
     $lesson$Risk connects an uncertain event to its possible effect on organizational goals. A simple risk record names the asset or process, the concern, the likely impact, a responsible owner, and a planned treatment.

GRC professionals help teams make informed decisions; they do not promise that risk can be reduced to zero. Use fictional organizations for practice.$lesson$,
     'https://www.nist.gov/cyberframework'),
    ('TC360-207', 0, 1, 'Policies Turn Intent into Practice',
     $lesson$A policy explains expected behavior and responsibilities. A procedure gives people steps to follow. Standards and guidelines add detail. Good documents are understandable, assigned an owner, reviewed, and updated when the organization changes.

Try it: Draft a short, plain-language rule for reporting a lost work device. Do not include confidential organization details.$lesson$,
     null),
    ('TC360-207', 1, 0, 'Controls and Evidence',
     $lesson$A control is a safeguard intended to meet an objective. Evidence helps show whether the control is designed and working. Examples include an approved procedure, a review record, or a documented test result.

Evidence must be relevant, current, and handled according to privacy rules. A screenshot alone may not explain who performed an action or when.$lesson$,
     null),
    ('TC360-207', 1, 1, 'Review, Improve and Communicate',
     $lesson$GRC work includes tracking findings, assigning owners, setting due dates, and checking whether corrective actions are complete. Communicate status in a way that helps leaders understand the remaining risk and required decisions.

Use clear language and avoid overstating what a review proves.$lesson$,
     'https://www.nist.gov/cyberframework'),
    ('TC360-208', 0, 0, 'Shared Responsibility in the Cloud',
     $lesson$Cloud providers secure parts of the underlying service, while customers remain responsible for choices such as identities, data, settings, and workloads. The exact split depends on the service type and provider agreement.

Never assume "the provider handles security" means every customer setting is safe. Begin by reading the provider's responsibility guide and your organization's approved cloud policy.$lesson$,
     'https://www.nist.gov/cyberframework'),
    ('TC360-208', 0, 1, 'Identity Is a Cloud Security Boundary',
     $lesson$Cloud identities can grant access to data and services from many locations. Use individual accounts, multi-factor authentication, least privilege, and a process to remove access when it is no longer needed.

Review access only when authorized. Never test or change a real cloud account unless it is assigned to you and covered by written scope.$lesson$,
     null),
    ('TC360-208', 1, 0, 'Protect Cloud Data',
     $lesson$Classify information before choosing where it may be stored. Apply approved access rules, encryption options, backup plans, and retention requirements. Avoid placing private data in public examples or shared course materials.

The right controls depend on the sensitivity of the data and the service configuration. Ask the data owner when the rules are unclear.$lesson$,
     null),
    ('TC360-208', 1, 1, 'Monitor and Recover Cloud Services',
     $lesson$Cloud operations need approved logging, alert ownership, change records, backups, and a tested recovery plan. Teams should know how to contact the provider and who can make emergency decisions.

Practice with a fictional architecture diagram or a dedicated training account. Do not change production resources as part of a learning exercise.$lesson$,
     'https://www.nist.gov/cyberframework')
)
insert into public.course_lessons (
  course_id, module_id, title, content, resource_url, sort_order
)
select course.id, module.id, lesson_seed.title, lesson_seed.content, lesson_seed.resource_url, lesson_seed.sort_order
from lesson_seed
join public.courses course on course.course_code = lesson_seed.course_code
join public.course_modules module
  on module.course_id = course.id and module.sort_order = lesson_seed.module_order
where not exists (
  select 1
  from public.course_lessons existing
  where existing.module_id = module.id
    and existing.sort_order = lesson_seed.sort_order
);

with quiz_seed(course_code, module_order, title, description, is_pop_quiz) as (
  values
    ('TC360-101', 0, 'Checkpoint: Cybersecurity Basics', 'Review what security protects and the CIA triad.', false),
    ('TC360-101', 1, 'Quick Check: Risk Vocabulary', 'Tell threats, vulnerabilities, risks, and controls apart.', true),
    ('TC360-101', 2, 'Checkpoint: Everyday Protection', 'Review practical account and device safeguards.', false),
    ('TC360-101', 3, 'Quick Check: Responsible Practice', 'Review safe response and professional authorization.', true),
    ('TC360-102', 0, 'Checkpoint: Network Foundations', 'Review devices, packets, LANs, and network protocols.', false),
    ('TC360-102', 1, 'Quick Check: Network Devices', 'Review routers, switches, access points, and layers.', true),
    ('TC360-102', 2, 'Checkpoint: Addressing and Services', 'Review MAC, IP, DNS, and DHCP concepts.', false),
    ('TC360-102', 3, 'Quick Check: Network Troubleshooting', 'Review safe, methodical troubleshooting habits.', true)
)
insert into public.course_quizzes (module_id, title, description, is_pop_quiz, max_attempts)
select module.id, quiz_seed.title, quiz_seed.description, quiz_seed.is_pop_quiz, 3
from quiz_seed
join public.courses course on course.course_code = quiz_seed.course_code
join public.course_modules module
  on module.course_id = course.id and module.sort_order = quiz_seed.module_order
where not exists (
  select 1
  from public.course_quizzes existing
  where existing.module_id = module.id and existing.title = quiz_seed.title
);

with question_seed(course_code, module_order, quiz_title, sort_order, prompt, choice_a, choice_b, choice_c, choice_d, correct_index, explanation) as (
  values
    ('TC360-101', 0, 'Checkpoint: Cybersecurity Basics', 0, 'Which statement best describes cybersecurity?', 'Protecting people, information, devices, and services', 'Replacing every computer each year', 'Making all information public', 'Avoiding all use of technology', 0, 'Cybersecurity combines people, processes, and technology to reduce harm.'),
    ('TC360-101', 0, 'Checkpoint: Cybersecurity Basics', 1, 'What does confidentiality aim to protect?', 'Access only by authorized people', 'The accuracy of every calculation', 'The speed of a network', 'The size of a backup', 0, 'Confidentiality limits information access to people who are allowed to see it.'),
    ('TC360-101', 0, 'Checkpoint: Cybersecurity Basics', 2, 'Which goal is about keeping information accurate and changes authorized?', 'Integrity', 'Availability', 'Confidentiality', 'Convenience', 0, 'Integrity is about accuracy and authorized changes.'),
    ('TC360-101', 0, 'Checkpoint: Cybersecurity Basics', 3, 'A learning service is unavailable during class. Which security goal is most directly affected?', 'Availability', 'Integrity', 'Confidentiality', 'Authentication', 0, 'Availability means people can use a service when it is needed.'),

    ('TC360-101', 1, 'Quick Check: Risk Vocabulary', 0, 'A weakness that could contribute to harm is a...', 'Vulnerability', 'Control', 'Backup', 'Policy', 0, 'A vulnerability is a weakness; a threat could cause harm by using or triggering it.'),
    ('TC360-101', 1, 'Quick Check: Risk Vocabulary', 1, 'Which example is a control?', 'A device-encryption safeguard', 'A lost laptop', 'A software weakness', 'A possible business impact', 0, 'A control is a safeguard that lowers likelihood or impact.'),
    ('TC360-101', 1, 'Quick Check: Risk Vocabulary', 2, 'A message asks for a password and says your account closes in minutes. What is the safest first response?', 'Pause and verify through a trusted channel', 'Reply with the password to avoid delay', 'Forward the message to classmates', 'Open its attachment on a school device', 0, 'Urgency and requests for secrets are warning signs; verify separately and report it.'),
    ('TC360-101', 1, 'Quick Check: Risk Vocabulary', 3, 'Why do teams prioritize risks?', 'Time and resources should address the most important risks first', 'Every risk can be removed completely', 'Only technical risks matter', 'Risk never changes', 0, 'Risk management compares likelihood, impact, and context.'),

    ('TC360-101', 2, 'Checkpoint: Everyday Protection', 0, 'Why use a different password for each important account?', 'A leaked password is less likely to unlock other accounts', 'It makes every password shorter', 'It removes the need for updates', 'It hides the account from its owner', 0, 'Unique passwords reduce the impact of one account exposure.'),
    ('TC360-101', 2, 'Checkpoint: Everyday Protection', 1, 'What does multi-factor authentication add?', 'Another proof of identity beyond the password', 'A public copy of the password', 'A guarantee that attacks are impossible', 'Automatic access for every device', 0, 'A second factor adds another check but does not eliminate all risk.'),
    ('TC360-101', 2, 'Checkpoint: Everyday Protection', 2, 'Why are backups useful?', 'They help recover important files after loss or failure', 'They prevent every suspicious email', 'They replace access controls', 'They make updates unnecessary', 0, 'Backups support recovery and should be tested.'),
    ('TC360-101', 2, 'Checkpoint: Everyday Protection', 3, 'Least privilege means...', 'Using only the access needed for a task', 'Sharing one administrator account', 'Giving every user the same permissions', 'Turning off account controls', 0, 'Least privilege limits access to what is needed.'),

    ('TC360-101', 3, 'Quick Check: Responsible Practice', 0, 'You suspect a school account was misused. What should you do?', 'Contact the designated support or security contact using a trusted route', 'Delete all related messages immediately', 'Try to access the suspected account', 'Post account details in a public chat', 0, 'Report promptly and follow the response process; do not investigate beyond your role.'),
    ('TC360-101', 3, 'Quick Check: Responsible Practice', 1, 'When may a learner assess a system?', 'Only when they have explicit authorization and stay within scope', 'Whenever the system has a public address', 'When a friend says it is probably okay', 'Only after finding a weakness', 0, 'Written permission and scope are required before testing.'),
    ('TC360-101', 3, 'Quick Check: Responsible Practice', 2, 'Which is a helpful incident note?', 'A factual time, affected device, observation, and action taken', 'A guess about who is responsible', 'A password copied from a screen', 'A list of unrelated personal details', 0, 'Clear factual notes help responders while protecting privacy.'),
    ('TC360-101', 3, 'Quick Check: Responsible Practice', 3, 'Which is a cybersecurity career path?', 'Governance, risk and compliance specialist', 'Password-sharing coordinator', 'Unapproved network explorer', 'Public-data collector', 0, 'Cybersecurity includes technical, operational, governance, and communication roles.'),

    ('TC360-102', 0, 'Checkpoint: Network Foundations', 0, 'What is a computer network?', 'Devices communicating over wired or wireless links', 'A single file stored on one device', 'A screen brightness setting', 'A password-protection method', 0, 'Networks connect devices so they can exchange information.'),
    ('TC360-102', 0, 'Checkpoint: Network Foundations', 1, 'What is a packet?', 'A smaller unit of data sent across a network', 'A type of monitor', 'A user permission', 'A backup schedule', 0, 'Network communication commonly divides data into packets.'),
    ('TC360-102', 0, 'Checkpoint: Network Foundations', 2, 'A LAN usually covers...', 'A limited location such as a home or classroom', 'Every network worldwide', 'Only mobile phone towers', 'One web browser tab', 0, 'A local area network serves a limited place.'),
    ('TC360-102', 0, 'Checkpoint: Network Foundations', 3, 'Why do devices use protocols?', 'To follow shared rules for communication', 'To avoid using addresses', 'To make every network private', 'To replace the router', 0, 'Protocols define how devices communicate.'),

    ('TC360-102', 1, 'Quick Check: Network Devices', 0, 'Which device commonly connects different networks?', 'Router', 'Keyboard', 'Printer tray', 'Web camera', 0, 'Routers forward traffic between networks.'),
    ('TC360-102', 1, 'Quick Check: Network Devices', 1, 'What does a wireless access point provide?', 'A way for Wi-Fi devices to join a network', 'A backup copy of files', 'An email password', 'A public website name', 0, 'An access point provides wireless network connectivity.'),
    ('TC360-102', 1, 'Quick Check: Network Devices', 2, 'Why are layered network models useful?', 'They group communication responsibilities to help learning and troubleshooting', 'They guarantee every network is identical', 'They remove the need for protocols', 'They encrypt every packet automatically', 0, 'Layered models make complex communication easier to discuss.'),
    ('TC360-102', 1, 'Quick Check: Network Devices', 3, 'What is the internet?', 'A global network of connected networks', 'A single router in a home', 'A type of private address', 'A device operating system', 0, 'The internet connects many networks using shared standards.'),

    ('TC360-102', 2, 'Checkpoint: Addressing and Services', 0, 'What is a primary role of an IP address?', 'Help identify an interface and route traffic between networks', 'Name a Wi-Fi password', 'Store a web page', 'Replace a network protocol', 0, 'IP addressing supports identification and routing.'),
    ('TC360-102', 2, 'Checkpoint: Addressing and Services', 1, 'What does DNS help a device do?', 'Find network information associated with a human-friendly name', 'Create a device backup', 'Choose a screen size', 'Encrypt every local file', 0, 'DNS helps resolve names to information used to reach services.'),
    ('TC360-102', 2, 'Checkpoint: Addressing and Services', 2, 'What can DHCP provide automatically?', 'Network settings such as an IP address', 'A user''s course grade', 'A device warranty', 'A web browser bookmark', 0, 'DHCP can supply network configuration to a device.'),
    ('TC360-102', 2, 'Checkpoint: Addressing and Services', 3, 'Which statement about a MAC address is accurate?', 'It is used for communication on a local network link', 'It is the same thing as a domain name', 'It always routes across the global internet', 'It is a user password', 0, 'MAC and IP addresses operate at different networking layers and purposes.'),

    ('TC360-102', 3, 'Quick Check: Network Troubleshooting', 0, 'What is a good first troubleshooting habit?', 'Write down the exact symptom and when it started', 'Change many settings at once', 'Reset shared equipment without approval', 'Assume the nearest person caused it', 0, 'A clear symptom and timeline help guide safe troubleshooting.'),
    ('TC360-102', 3, 'Quick Check: Network Troubleshooting', 1, 'What should a learner do before changing school network settings?', 'Get permission from the responsible administrator', 'Ask another student to guess', 'Try every available setting', 'Publish the network details online', 0, 'Shared infrastructure should only be changed by authorized people.'),
    ('TC360-102', 3, 'Quick Check: Network Troubleshooting', 2, 'Why change one thing at a time?', 'It makes the effect of each change easier to understand', 'It guarantees the network is secure', 'It avoids recording results', 'It removes the need for a network map', 0, 'Controlled changes make troubleshooting more reliable.'),
    ('TC360-102', 3, 'Quick Check: Network Troubleshooting', 3, 'What belongs in a simple network diagram?', 'Devices, links, and the router or gateway', 'Personal passwords', 'Unrelated student records', 'Private messages', 0, 'A useful diagram shows network structure without exposing secrets.')
)
insert into public.course_quiz_questions (
  quiz_id, prompt, choices, correct_index, explanation, sort_order
)
select quiz.id,
       question_seed.prompt,
       jsonb_build_array(
         answer_order.options[(answer_order.rotation % 4) + 1],
         answer_order.options[((answer_order.rotation + 1) % 4) + 1],
         answer_order.options[((answer_order.rotation + 2) % 4) + 1],
         answer_order.options[((answer_order.rotation + 3) % 4) + 1]
       ),
       mod(question_seed.correct_index - answer_order.rotation + 4, 4),
       question_seed.explanation,
       question_seed.sort_order
from question_seed
join public.courses course on course.course_code = question_seed.course_code
join public.course_modules module
  on module.course_id = course.id and module.sort_order = question_seed.module_order
join public.course_quizzes quiz
  on quiz.module_id = module.id and quiz.title = question_seed.quiz_title
cross join lateral (
  select array[
    question_seed.choice_a,
    question_seed.choice_b,
    question_seed.choice_c,
    question_seed.choice_d
  ] as options,
  mod(question_seed.module_order + question_seed.sort_order, 4) as rotation
) answer_order
where not exists (
  select 1
  from public.course_quiz_questions existing
  where existing.quiz_id = quiz.id
    and existing.sort_order = question_seed.sort_order
);
