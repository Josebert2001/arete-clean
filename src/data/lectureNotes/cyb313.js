// CYB 313 — Cybersecurity Risks Analysis, Challenges and Mitigation
// Converted from "Cybersecurity Risks Analysis, Challenges and Mitigation —
// Lecture Notes" (BSc Cybersecurity, 300 Level, departmental teaching
// material), which is based primarily on NIST SP 800-30 (July 2002), "Risk
// Management Guide for Information Technology Systems" by Gary Stoneburner,
// Alice Goguen and Alexis Feringa.
//
// Topic number = teaching chapter. The notes' own front matter (purpose,
// source note, learning outcomes, course map) opens topic 1; the conclusion,
// source and lecturer's note close topic 7. The "Suggested Teaching and
// Learning Approach" page is addressed to lecturers and is omitted.
//
// Everything is the notes' own wording. Chapter 7 is, in the notes' own
// words, an instructional chapter written for the course and not a section
// of NIST SP 800-30; its teaching note is kept as plain text, not as a
// `note` callout, because a `note` renders as "Added for clarity" and this
// text is the department's, not an addition.
//
// The review questions run 1–52 in the source as one continuous list; here
// each block is numbered from 1, so a question's number is local to its
// chapter or section.
//
// Which outline items each topic reaches is recorded on the course as
// `noteCoverage` (courses.js), not here.

export const cyb313LectureNotes = [
  // ─────────────────────────────────────────────────────────────────
  //  TOPIC 1 — INTRODUCTION TO CYBERSECURITY RISK MANAGEMENT
  // ─────────────────────────────────────────────────────────────────
  {
    number: "1",
    title: "Introduction to cybersecurity risk management",
    sections: [
      {
        type: "text",
        heading: "About these lecture notes",
        text: "These notes introduce undergraduate students to the principles and practice of identifying, assessing, treating and monitoring cybersecurity risks. They are organised into seven teaching chapters for classroom delivery.",
      },
      {
        type: "text",
        text: "Source structure note: the supplied NIST SP 800-30 (July 2002) contains five numbered sections: Introduction; Risk Management Overview; Risk Assessment; Risk Mitigation; and Evaluation and Assessment. Chapters 1–6 explain and reorganise those source sections for teaching. Chapter 7 is an instructional application chapter created to help students practise the source framework; it is not a chapter in the original NIST publication.",
      },
      {
        type: "text",
        text: "The 2002 publication is a foundational historical guide. Its terminology and core method are retained here. Organisations should consult current standards and applicable law when implementing a contemporary risk programme.",
      },
      {
        type: "text",
        heading: "Course description",
        text: "The course examines how organisations identify information assets, understand threats and vulnerabilities, estimate likelihood and impact, determine risk, select cost-effective safeguards, and review the effectiveness of security measures. It emphasises that cybersecurity risk management is an organisational management responsibility, not merely a technical activity.",
      },
      {
        type: "bullets",
        heading: "Learning outcomes",
        items: [
          "Explain the meaning of cybersecurity risk and the purpose of risk management.",
          "Describe how risk management supports organisational missions and the system development life cycle (SDLC).",
          "Identify information-system assets, boundaries, threat-sources and vulnerabilities.",
          "Apply the nine-step risk assessment process presented in NIST SP 800-30.",
          "Interpret likelihood, impact and risk-level ratings.",
          "Compare risk mitigation options and recommend suitable controls.",
          "Explain cost-benefit analysis, residual risk and continuous evaluation.",
          "Prepare a basic risk assessment report and safeguard implementation plan.",
        ],
      },
      {
        type: "table",
        heading: "Course map",
        headers: ["Teaching chapter", "Main focus", "NIST SP 800-30 alignment"],
        rows: [
          ["1", "Introduction to cybersecurity risk management", "Section 1"],
          ["2", "Risk management overview and SDLC", "Section 2"],
          ["3", "Risk assessment: steps 1–6", "Section 3"],
          ["4", "Risk determination, recommendations and documentation", "Section 3, steps 7–9"],
          ["5", "Risk mitigation and security controls", "Section 4"],
          ["6", "Evaluation, assessment and continuous improvement", "Section 5"],
          ["7", "Integrated case study, practical exercise and revision", "Teaching application; not an original NIST section"],
        ],
      },
      {
        type: "text",
        heading: "1.1 Introduction",
        text: "Every organisation has a mission: a university teaches and conducts research; a bank provides financial services; a hospital delivers healthcare; and a government agency provides public services. These organisations increasingly depend on information technology to store, process and transmit information. A failure or compromise of those systems can interrupt services, expose confidential information, damage trust and create financial or legal consequences.",
      },
      {
        type: "text",
        text: "NIST SP 800-30 emphasises that the principal goal of risk management is to protect the organisation and its ability to perform its mission — not simply to protect computers. Risk management should therefore be treated as an essential management function.",
      },
      {
        type: "text",
        heading: "1.2 Meaning of risk",
        text: "The 2002 NIST guide describes risk as the net negative impact of the exercise of a vulnerability, considering both the probability and impact of occurrence. In practical terms, risk exists when a threat can exploit a weakness and cause harm.",
      },
      {
        type: "table",
        headers: ["Term", "Meaning", "Example"],
        rows: [
          ["Asset", "Something valuable to the organisation that needs protection.", "Student records, payment database, servers, reputation."],
          ["Threat-source", "A circumstance or event with the potential to cause harm.", "Cybercriminal, negligent employee, flood, power failure."],
          ["Threat", "The potential for a threat-source to exploit or trigger a vulnerability.", "An attacker exploiting an exposed remote service."],
          ["Vulnerability", "A flaw or weakness in security procedures, design, implementation or internal controls.", "Weak passwords, unpatched software, excessive privileges."],
          ["Likelihood", "The assessed chance that a threat will exploit a vulnerability.", "High, moderate or low likelihood."],
          ["Impact", "The magnitude of harm if the event occurs.", "Loss of data, service interruption, financial loss."],
          ["Risk", "The combination of likelihood and impact in the context of a vulnerability and threat.", "A likely account compromise with serious consequences."],
          ["Control/safeguard", "A measure that reduces risk.", "MFA, backups, access reviews, staff training."],
        ],
      },
      {
        type: "text",
        heading: "1.3 The relationship between threats, vulnerabilities and risk",
        text: "A threat-source does not automatically create risk. A threat becomes relevant when a vulnerability exists that it can exploit or accidentally trigger. Existing safeguards may reduce the likelihood of successful exploitation or reduce the resulting impact.",
      },
      {
        type: "text",
        text: "Example: a cybercriminal may attempt to access a university portal. If the portal has weak authentication and no effective monitoring, the threat may exploit those weaknesses. If the attacker changes grades or steals student records, the university may suffer integrity, confidentiality, legal and reputational consequences.",
      },
      {
        type: "termlist",
        heading: "1.4 Core security goals",
        items: [
          { term: "Confidentiality", def: "Information is accessible only to authorised persons or systems." },
          { term: "Integrity", def: "Information and systems remain accurate, complete and protected from unauthorised alteration." },
          { term: "Availability", def: "Information and services are accessible when required." },
          { term: "Accountability", def: "Actions can be traced to the responsible user, process or system." },
          { term: "Assurance", def: "There is justified confidence that security measures operate as intended." },
        ],
      },
      {
        type: "text",
        heading: "1.5 Purpose and objectives of risk management",
        text: "The NIST guide presents risk management as the process of identifying risk, assessing risk and taking steps to reduce risk to an acceptable level. It supports organisations by:",
      },
      {
        type: "bullets",
        items: [
          "Securing systems that store, process or transmit organisational information.",
          "Helping management make informed decisions about security priorities and IT expenditure.",
          "Supporting decisions to authorise systems based on documented risk information.",
          "Selecting cost-effective safeguards to protect mission-critical information.",
          "Making risk visible to business owners and other decision-makers.",
        ],
      },
      {
        type: "bullets",
        heading: "1.6 Why cybersecurity risk management matters",
        items: [
          "Organisations depend on digital systems to deliver essential services.",
          "Security incidents can cause financial, operational, legal and reputational damage.",
          "Resources are limited, so organisations must prioritise the most significant risks.",
          "Risk assessment helps management understand the consequences of accepting or treating risk.",
          "Risk management provides a repeatable basis for security planning and accountability.",
        ],
      },
      {
        type: "text",
        heading: "1.7 Scope and target audience",
        text: "The guide is intended for technical and non-technical personnel who support or use the risk management process. This includes senior management, mission and business owners, information-system owners, IT security personnel, system and network administrators, application developers, auditors and end users.",
      },
      {
        type: "bullets",
        heading: "Key takeaways",
        items: [
          "Risk management protects organisational mission and services.",
          "Risk is assessed by considering threats, vulnerabilities, likelihood and impact.",
          "Security is a shared organisational responsibility.",
          "Controls should be selected in light of risk and organisational priorities.",
        ],
      },
      {
        type: "bullets",
        heading: "Review questions",
        items: [
          "1. Define cybersecurity risk using the NIST SP 800-30 framing.",
          "2. Differentiate a threat-source, a threat and a vulnerability.",
          "3. Explain why risk management is a management responsibility.",
          "4. Describe the five security goals listed in these notes.",
        ],
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────
  //  TOPIC 2 — RISK MANAGEMENT OVERVIEW
  // ─────────────────────────────────────────────────────────────────
  {
    number: "2",
    title: "Risk management overview",
    sections: [
      {
        type: "text",
        heading: "2.1 The three major processes",
        text: "NIST SP 800-30 groups risk management into three interconnected processes:",
      },
      {
        type: "table",
        headers: ["Process", "Purpose", "Typical output"],
        rows: [
          ["Risk assessment", "Identify and evaluate risks to the IT system and its operating environment.", "Risk assessment report; prioritised risks; control recommendations."],
          ["Risk mitigation", "Evaluate, select and implement safeguards to reduce risk to an acceptable level.", "Selected controls; assigned responsibilities; implementation plan; residual risk."],
          ["Evaluation and assessment", "Review security practices and reassess risk as systems and environments change.", "Updated risk information; improvement actions."],
        ],
      },
      {
        type: "text",
        heading: "2.2 Importance of risk management",
        text: "Risk management enables management to understand the threats facing an information system, identify weaknesses, estimate the seriousness of potential consequences and select safeguards. It also helps justify expenditure: an organisation can compare the expected benefit of a safeguard with its implementation and maintenance costs.",
      },
      {
        type: "text",
        heading: "2.3 Integration into the system development life cycle",
        text: "The NIST guide explains that risk management should be integrated into the SDLC rather than performed only after a system has been deployed. The five SDLC phases are:",
      },
      {
        type: "table",
        headers: ["SDLC phase", "Risk management activities"],
        rows: [
          ["1. Initiation", "Identify system purpose, scope, sensitivity, criticality and high-level risks; consider security requirements."],
          ["2. Development or acquisition", "Analyse design choices, identify security requirements, evaluate proposed controls and consider risks introduced by suppliers or technology."],
          ["3. Implementation", "Assess the implemented system, test safeguards, identify vulnerabilities and address weaknesses before operation."],
          ["4. Operation or maintenance", "Monitor controls, review incidents and changes, reassess risks and maintain safeguards."],
          ["5. Disposal", "Plan secure information retention, migration, sanitisation and system/component disposal."],
        ],
      },
      {
        type: "text",
        text: "The exact activities depend on the system and the organisation. The key principle is that risk decisions should influence system decisions throughout its life.",
      },
      {
        type: "table",
        heading: "2.4 Key roles and responsibilities",
        headers: ["Role", "Typical responsibility"],
        rows: [
          ["Senior management", "Set direction, approve policy, provide resources and determine acceptable risk."],
          ["Mission/business owner", "Explain business objectives, service criticality and consequences of disruption."],
          ["Information-system owner", "Account for the system, its operation, security documentation and risk treatment."],
          ["IT security professional", "Coordinate assessment, analyse threats and vulnerabilities, recommend safeguards."],
          ["System/network administrator", "Provide technical information and implement or maintain technical safeguards."],
          ["Application developer", "Build security into system design, coding, testing and maintenance."],
          ["Auditor/reviewer", "Independently examine controls, evidence and compliance."],
          ["Users", "Follow policies, protect credentials and report suspicious activity."],
        ],
      },
      {
        type: "bullets",
        heading: "2.5 Common challenges in risk management",
        items: [
          "Incomplete asset inventories or unclear system boundaries.",
          "Insufficient information about threats, vulnerabilities or business impact.",
          "Limited budget, staffing or specialist skills.",
          "Management treating cybersecurity as solely an IT responsibility.",
          "Rapidly changing systems, suppliers, users and attack methods.",
          "Overreliance on technical tools without interviews, document review or business context.",
          "Failure to assign ownership for risk decisions and remediation.",
        ],
      },
      {
        type: "bullets",
        heading: "Key takeaways",
        items: [
          "Risk assessment, mitigation and evaluation are linked processes.",
          "Risk management should be considered throughout the SDLC.",
          "Effective risk management requires technical and non-technical stakeholders.",
          "Management must own risk decisions and provide resources.",
        ],
      },
      {
        type: "bullets",
        heading: "Review questions",
        items: [
          "1. Identify and explain the three major risk management processes.",
          "2. Why should risk management be integrated into the SDLC?",
          "3. Describe the responsibility of a system owner and a security professional.",
          "4. State four challenges that can weaken a risk management programme.",
        ],
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────
  //  TOPIC 3 — CYBERSECURITY RISK ASSESSMENT (STEPS 1–6)
  // ─────────────────────────────────────────────────────────────────
  {
    number: "3",
    title: "Cybersecurity risk assessment: steps 1–6",
    sections: [
      {
        type: "text",
        heading: "3.1 Meaning and purpose of risk assessment",
        text: "Risk assessment is the systematic process of identifying risks to an IT system and determining the extent to which threats and vulnerabilities may affect the organisation. It provides information for management decisions and for selecting appropriate controls.",
      },
      {
        type: "text",
        text: "The NIST SP 800-30 methodology contains nine steps. This chapter explains steps 1–6; Chapter Four covers steps 7–9.",
      },
      {
        type: "text",
        heading: "3.2 Step 1: System characterisation",
        text: "System characterisation establishes what is being assessed and the environment in which it operates. Without a clear understanding of the system, the assessment may overlook important assets, interfaces or dependencies.",
      },
      {
        type: "bullets",
        heading: "System-related information to collect",
        items: [
          "Hardware: servers, workstations, laptops, mobile devices, network equipment and storage.",
          "Software: operating systems, applications, databases, security tools and firmware.",
          "Interfaces: connections to other systems, networks, cloud services and external organisations.",
          "Data and information: categories of information, sensitivity, criticality, owners and users.",
          "People: administrators, developers, users, contractors and third parties.",
          "System mission and business purpose: services supported and consequences of disruption.",
          "Operational environment: physical location, network architecture, hosting arrangements and dependencies.",
          "Security requirements and existing controls: policies, procedures and safeguards.",
        ],
      },
      {
        type: "bullets",
        heading: "Information-gathering techniques",
        items: [
          "Questionnaires: structured questions distributed to technical and non-technical personnel.",
          "Interviews and site visits: discussions and observation of how the system is operated and protected.",
          "Document review: examination of policies, system manuals, architecture diagrams, audit reports, prior assessments and test results.",
          "Automated scanning and mapping tools: technical methods for identifying hosts, services and system configurations.",
        ],
      },
      {
        type: "text",
        text: "Output of Step 1: a description of the IT system, its operational environment and its boundaries.",
      },
      {
        type: "text",
        heading: "3.3 Step 2: Threat identification",
        text: "A threat is the potential for a threat-source to exercise or exploit a specific vulnerability. The objective is to identify plausible threat-sources and prepare a threat statement relevant to the system being assessed.",
      },
      {
        type: "table",
        headers: ["Threat-source category", "Examples"],
        rows: [
          ["Natural", "Floods, earthquakes, storms, landslides and electrical storms."],
          ["Human — intentional", "Cybercriminals, hackers, malicious insiders, industrial espionage and deliberate sabotage."],
          ["Human — unintentional", "Accidental deletion, incorrect data entry, misconfiguration, negligence and user error."],
          ["Environmental", "Long-term power failure, pollution, chemicals, water leakage and equipment-room conditions."],
        ],
      },
      {
        type: "text",
        text: "Human threat-sources may have different motivations, such as financial gain, revenge, curiosity, competitive advantage, challenge or disruption. Their actions may include unauthorised access, social engineering, fraud, data theft, malicious code, system tampering or denial of service.",
      },
      {
        type: "text",
        text: "Threat statements should be tailored to the organisation. A data centre located in a flood-prone area may face a different natural-threat profile from one located elsewhere; however, local environmental events such as leaking pipes may still be relevant.",
      },
      {
        type: "text",
        text: "Output of Step 2: a list or statement of threat-sources that could exploit system vulnerabilities.",
      },
      {
        type: "text",
        heading: "3.4 Step 3: Vulnerability identification",
        text: "A vulnerability is a flaw or weakness in security procedures, system design, implementation or internal controls that could be exploited or accidentally triggered and result in a security breach or violation of security policy.",
      },
      {
        type: "bullets",
        heading: "Examples of vulnerabilities",
        items: [
          "Accounts belonging to terminated employees remain active.",
          "Default or weak passwords are used.",
          "Software patches are not applied.",
          "Firewall rules expose unnecessary services.",
          "Users have excessive privileges.",
          "Backups are absent, incomplete or not tested.",
          "Sensitive data is not adequately protected.",
          "Security procedures are undocumented or inconsistently followed.",
        ],
      },
      {
        type: "text",
        text: "The system's life-cycle stage affects the vulnerability assessment. For a system still being designed, assess policies, planned procedures and requirements. During implementation, examine design documents and test results. For an operational system, review actual technical and procedural safeguards.",
      },
      {
        type: "text",
        text: "NIST identifies previous risk assessments, audit reports, anomaly reports, security reviews, test results, vendor advisories, vulnerability information and security testing as useful sources.",
      },
      {
        type: "text",
        heading: "3.5 Step 4: Control analysis",
        text: "Control analysis examines safeguards that are already in place or planned for the system. The assessor considers whether controls are correctly designed, implemented and operating, and whether they reduce the likelihood or impact of a threat.",
      },
      {
        type: "table",
        headers: ["Control method", "Explanation", "Examples"],
        rows: [
          ["Technical", "Implemented through hardware, software or system configuration.", "Access controls, encryption, firewalls, authentication, logging."],
          ["Management", "Policies, plans and oversight that direct security activities.", "Security policy, risk assessment, contingency planning, audits."],
          ["Operational", "Day-to-day procedures and human practices.", "Training, visitor control, backup procedures, account reviews."],
        ],
      },
      {
        type: "text",
        text: "Controls may be preventive, detective or corrective. Preventive controls seek to stop an incident; detective controls identify events; corrective controls restore systems or reduce harm after an event. One safeguard may contribute to more than one purpose.",
      },
      {
        type: "text",
        heading: "3.6 Step 5: Likelihood determination",
        text: "Likelihood determination estimates the probability that a potential vulnerability may be exercised by a given threat-source in the system's operating environment. The NIST guide considers threat-source motivation and capability, the nature of the vulnerability, and the existence and effectiveness of controls.",
      },
      {
        type: "table",
        headers: ["Rating", "General interpretation"],
        rows: [
          ["High", "The threat-source is highly motivated and capable, and controls are insufficient to prevent exploitation."],
          ["Medium", "The threat-source is motivated and capable, but controls may impede successful exploitation."],
          ["Low", "The threat-source lacks motivation or capability, or controls are effective enough to make exploitation unlikely."],
        ],
      },
      {
        type: "text",
        heading: "3.7 Step 6: Impact analysis",
        text: "Impact analysis determines the magnitude of harm that could result if a threat successfully exploits a vulnerability. Consider the value and sensitivity of affected information, the importance of the system, and the consequences for organisational operations.",
      },
      {
        type: "table",
        headers: ["Impact dimension", "Questions to consider"],
        rows: [
          ["Confidentiality", "Could personal, financial, research or proprietary information be disclosed?"],
          ["Integrity", "Could records, transactions, grades or configurations be altered or corrupted?"],
          ["Availability", "Could users lose access to essential systems or services?"],
          ["Financial", "Could the incident cause direct loss, recovery costs or penalties?"],
          ["Operational", "Could normal services be delayed or stopped?"],
          ["Legal and regulatory", "Could contractual, statutory or regulatory obligations be breached?"],
          ["Reputation and trust", "Could students, customers, partners or the public lose confidence?"],
        ],
      },
      {
        type: "text",
        text: "The NIST guide uses impact categories such as high, medium and low. The assessor should use documented criteria that reflect the organisation's mission and the sensitivity and criticality of its information.",
      },
      {
        type: "text",
        heading: "Worked example: university student portal",
        text: "Asset: student records and online registration service. Threat-source: an external attacker. Vulnerability: weak authentication and insufficient account monitoring. Existing controls: password-based login and basic logging. Likelihood: assessed as medium or high depending on evidence. Impact: high if student records are altered or exposed. This information is carried forward to risk determination in Chapter Four.",
      },
      {
        type: "bullets",
        heading: "Key takeaways",
        items: [
          "Define the system boundary before assessing risk.",
          "Threats and vulnerabilities must be considered together.",
          "Assess existing controls rather than assuming they work.",
          "Likelihood and impact should be based on evidence and consistent criteria.",
        ],
      },
      {
        type: "bullets",
        heading: "Review questions",
        items: [
          "1. What information is collected during system characterisation?",
          "2. Distinguish natural, human and environmental threat-sources.",
          "3. Give five examples of system vulnerabilities.",
          "4. Explain the purpose of control analysis.",
          "5. What factors influence likelihood and impact ratings?",
        ],
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────
  //  TOPIC 4 — RISK DETERMINATION AND DOCUMENTATION (STEPS 7–9)
  // ─────────────────────────────────────────────────────────────────
  {
    number: "4",
    title: "Risk determination and documentation: steps 7–9",
    sections: [
      {
        type: "text",
        heading: "4.1 Step 7: Risk determination",
        text: "Risk determination brings together the results of threat identification, vulnerability identification, control analysis, likelihood determination and impact analysis. The aim is to establish the risk level for each relevant threat/vulnerability scenario and help management prioritise action.",
      },
      {
        type: "text",
        text: "In the NIST 2002 approach, risk is determined by considering the likelihood that a threat will exploit a vulnerability and the resulting impact. A risk-level matrix can be used to combine likelihood and impact ratings.",
      },
      {
        type: "table",
        headers: ["Likelihood \\ Impact", "Low impact", "Medium impact", "High impact"],
        rows: [
          ["High likelihood", "Medium", "High", "High"],
          ["Medium likelihood", "Low", "Medium", "High"],
          ["Low likelihood", "Low", "Low", "Medium"],
        ],
      },
      {
        type: "text",
        text: "This teaching matrix is a simplified illustration of the matrix approach. An organisation should define and approve its own rating criteria and matrix, and should not treat a rating as a mathematically precise prediction.",
      },
      {
        type: "table",
        heading: "4.2 Understanding risk levels",
        headers: ["Risk level", "General meaning", "Typical management response"],
        rows: [
          ["High", "Potential for serious harm or significant disruption; prompt attention is warranted.", "Prioritise treatment, assign an owner and establish a target date."],
          ["Medium", "Meaningful exposure that requires planned action and monitoring.", "Develop a proportionate treatment plan and monitor progress."],
          ["Low", "Limited exposure under current assumptions and controls.", "Document the decision, maintain safeguards and review when conditions change."],
        ],
      },
      {
        type: "text",
        heading: "4.3 Step 8: Control recommendations",
        text: "After risks have been rated, the assessor recommends controls or alternative actions that can reduce the identified risks. Recommendations should be practical, proportionate and linked to the specific vulnerability and threat scenario.",
      },
      {
        type: "text",
        text: "Examples include disabling unnecessary services, applying patches, strengthening authentication, limiting privileges, improving physical protection, training users, testing backups, improving monitoring and formalising incident-response procedures. Recommendations should account for feasibility, effectiveness, organisational needs and cost.",
      },
      {
        type: "text",
        heading: "4.4 Step 9: Results documentation",
        text: "The risk assessment report communicates the assessment method, findings and recommendations to management and relevant system owners. It provides the basis for risk treatment decisions and later review.",
      },
      {
        type: "bullets",
        heading: "Suggested risk assessment report contents",
        items: [
          "Executive summary and purpose of the assessment.",
          "System description, mission, boundaries and operating environment.",
          "Assessment scope, assumptions, limitations and methodology.",
          "Identified assets and relevant information types.",
          "Threat-sources and threat scenarios.",
          "Vulnerabilities and existing controls.",
          "Likelihood and impact ratings with supporting rationale.",
          "Risk levels and prioritised findings.",
          "Recommended controls and proposed next steps.",
          "Appendices containing evidence, interview records or supporting tables.",
        ],
      },
      {
        type: "table",
        heading: "4.5 Sample risk register",
        headers: ["Asset / process", "Threat and vulnerability", "Likelihood", "Impact", "Risk", "Suggested action"],
        rows: [
          ["Student portal", "Attacker exploits weak authentication", "Medium", "High", "High", "Introduce stronger authentication, rate limiting and monitoring."],
          ["Finance database", "Unpatched database software exploited", "Medium", "High", "High", "Apply vendor updates after testing; restrict network access."],
          ["Staff laptops", "Device loss exposes locally stored data", "Medium", "Medium", "Medium", "Encrypt devices, enforce screen locks and remote-wipe procedures."],
          ["Department file share", "Excessive user permissions expose records", "High", "Medium", "High", "Review access rights and apply least privilege."],
        ],
      },
      {
        type: "text",
        heading: "4.6 Risk assessment in practice",
        text: "A good assessment is evidence-based, understandable and repeatable. Ratings should be explained rather than presented without justification. The report should distinguish confirmed facts from assumptions, and identify where further information is required.",
      },
      {
        type: "bullets",
        heading: "Key takeaways",
        items: [
          "Risk determination combines likelihood and impact.",
          "Risk ratings support prioritisation; they do not replace judgement.",
          "Recommendations should address identified causes and consequences.",
          "The report records the reasoning behind risk decisions.",
        ],
      },
      {
        type: "bullets",
        heading: "Review questions",
        items: [
          "1. Explain how likelihood and impact contribute to risk determination.",
          "2. What is the purpose of a risk-level matrix?",
          "3. List the main sections of a risk assessment report.",
          "4. Why should an assessor document assumptions and limitations?",
        ],
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────
  //  TOPIC 5 — CYBERSECURITY RISK MITIGATION
  // ─────────────────────────────────────────────────────────────────
  {
    number: "5",
    title: "Cybersecurity risk mitigation",
    sections: [
      {
        type: "text",
        heading: "5.1 Meaning of risk mitigation",
        text: "Risk mitigation is the process of prioritising risks and selecting, implementing and maintaining safeguards to reduce them to an acceptable level. The NIST guide stresses that management should use risk assessment results to decide which risks require action and which controls are cost-effective.",
      },
      {
        type: "table",
        heading: "5.2 Risk mitigation options",
        headers: ["Option", "Meaning", "Example"],
        rows: [
          ["Risk assumption", "Accept the risk and continue operating, usually with management awareness and approval.", "Accept a low-level risk where treatment costs exceed likely benefit."],
          ["Risk avoidance", "Stop the activity or remove the source of risk.", "Withdraw an insecure service that is no longer required."],
          ["Risk limitation", "Implement safeguards to reduce likelihood or impact.", "Use MFA, backups, network segmentation and monitoring."],
          ["Risk planning", "Develop a plan to manage risk through prioritised actions and responsibilities.", "Create a documented remediation and contingency plan."],
          ["Research and acknowledgement", "Study the risk further and formally acknowledge it where more information is needed before a decision.", "Conduct additional testing before selecting a control."],
          ["Risk transference", "Shift or share some financial or operational consequences with another party.", "Use insurance or contractual arrangements with a service provider."],
        ],
      },
      {
        type: "text",
        text: "Transference does not remove all responsibility. An organisation may still be accountable for its information, customers and legal obligations even when a third party provides a service or insurance.",
      },
      {
        type: "table",
        heading: "5.3 NIST seven-step control implementation approach",
        headers: ["Step", "Activity", "Expected output"],
        rows: [
          ["1", "Prioritise actions according to assessed risk.", "Ranked list of actions, from higher to lower risk."],
          ["2", "Evaluate recommended control options for feasibility and effectiveness.", "List of possible controls."],
          ["3", "Conduct cost-benefit analysis, including the impact of implementing or not implementing controls and associated costs.", "Cost-benefit analysis."],
          ["4", "Select the most appropriate controls.", "Selected controls."],
          ["5", "Assign responsibility to people or teams with appropriate expertise.", "List of responsible persons."],
          ["6", "Develop a safeguard implementation plan, including risks, controls, resources, priorities, owners, dates and maintenance.", "Implementation plan."],
          ["7", "Implement selected controls and determine the remaining risk.", "Implemented safeguards and residual risk."],
        ],
      },
      {
        type: "text",
        heading: "5.4 Categories of security controls",
        text: "Technical security controls are implemented through hardware, software or system configuration. Examples include identification and authentication, access control, audit trails, encryption, network protection, system integrity mechanisms and backup technologies.",
      },
      {
        type: "text",
        text: "Management security controls establish the governance and direction of the security programme. Examples include security policies, risk assessment, security planning, personnel security, security awareness strategy, contingency planning and periodic reviews.",
      },
      {
        type: "text",
        text: "Operational security controls are carried out by people and operating procedures. Examples include personnel practices, physical and environmental protection, production and input/output controls, incident handling, backup operations and user awareness activities.",
      },
      {
        type: "text",
        heading: "5.5 Cost-benefit analysis",
        text: "A safeguard should be assessed in terms of the harm it may prevent or reduce and the cost of acquiring, implementing, operating and maintaining it. The analysis should consider both the impact of implementing the control and the impact of not implementing it.",
      },
      {
        type: "text",
        text: "Costs may include hardware and software, licensing, staff time, training, maintenance, service disruption and ongoing monitoring. Benefits may include reduced likelihood of incidents, lower impact, improved availability, stronger compliance and increased confidence.",
      },
      {
        type: "definition",
        heading: "5.6 Residual risk",
        text: "Residual risk is the risk that remains after safeguards have been implemented. Controls may reduce risk without eliminating it. Management should understand and explicitly decide whether the remaining risk is acceptable, whether additional treatment is required, or whether the activity should be changed or stopped.",
      },
      {
        type: "text",
        heading: "5.7 Example: protecting a university portal",
        text: "Assessment finding: account takeover is a high risk because users rely on weak passwords and monitoring is limited. Proposed treatment: implement multi-factor authentication, apply login throttling, review privileged accounts, improve logging and train users. The university assigns an owner, budget and completion date. After implementation, the team tests the controls and reassesses the scenario. If the likelihood falls but phishing and user error remain possible, residual risk still exists and must be recorded.",
      },
      {
        type: "bullets",
        heading: "Key takeaways",
        items: [
          "Risk treatment should be prioritised according to assessed risk.",
          "NIST describes six risk mitigation options and a seven-step control implementation approach.",
          "Controls may be technical, management or operational.",
          "Cost-benefit analysis supports proportionate decisions.",
          "Residual risk remains after controls and requires management attention.",
        ],
      },
      {
        type: "bullets",
        heading: "Review questions",
        items: [
          "1. Explain the six risk mitigation options in the 2002 guide.",
          "2. List and explain the seven control implementation steps.",
          "3. Differentiate technical, management and operational controls.",
          "4. What is residual risk?",
          "5. What factors should be included in cost-benefit analysis?",
        ],
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────
  //  TOPIC 6 — EVALUATION AND ASSESSMENT
  // ─────────────────────────────────────────────────────────────────
  {
    number: "6",
    title: "Evaluation and assessment",
    sections: [
      {
        type: "text",
        heading: "6.1 Purpose of evaluation and assessment",
        text: "Risk management is not a one-time exercise. Systems, threats, vulnerabilities, organisational priorities and safeguards change. Evaluation and assessment help determine whether the security programme remains appropriate and whether implemented controls continue to operate effectively.",
      },
      {
        type: "text",
        heading: "6.2 Good security practice",
        text: "The NIST guide's discussion of good security practice encourages organisations to establish a disciplined security programme and maintain awareness of the condition of their systems and safeguards. In practical teaching terms, good practice includes:",
      },
      {
        type: "bullets",
        items: [
          "Maintain current system inventories, diagrams and security documentation.",
          "Assign clear ownership for systems, risks and safeguards.",
          "Apply approved security policies and procedures consistently.",
          "Train users and administrators to recognise and report security concerns.",
          "Review access rights and remove access that is no longer required.",
          "Maintain and test backups and recovery arrangements.",
          "Review logs, incidents, exceptions and control performance.",
          "Keep systems and software maintained and address known weaknesses.",
          "Reassess risk when significant system, business or threat changes occur.",
        ],
      },
      {
        type: "bullets",
        heading: "6.3 Keys to success",
        items: [
          "Senior management commitment: leadership must support the programme and make risk decisions.",
          "Full support and participation: system owners, users, IT staff and business units must contribute.",
          "Competence and resources: personnel need appropriate skills, time, tools and budget.",
          "Clear scope and methodology: assessments should have defined boundaries and consistent criteria.",
          "Useful communication: findings must be understandable to decision-makers.",
          "Documented accountability: each action should have an owner and target date.",
          "Continuous review: risk information and controls must be revisited as conditions change.",
        ],
      },
      {
        type: "table",
        heading: "6.4 Continuous risk management cycle",
        headers: ["Stage", "Guiding question", "Example activity"],
        rows: [
          ["Identify", "What assets and risks matter?", "Update asset inventory and identify new threats."],
          ["Assess", "How likely is the event and how serious would it be?", "Review vulnerabilities, controls, likelihood and impact."],
          ["Treat", "What should be done about the risk?", "Select safeguards, avoid, transfer or accept risk."],
          ["Monitor", "Are controls still effective and has the environment changed?", "Review logs, incidents, audit results and system changes."],
          ["Improve", "What needs to change based on the evidence?", "Update procedures, controls and the risk register."],
        ],
      },
      {
        type: "bullets",
        heading: "6.5 Triggers for reassessment",
        items: [
          "Introduction of a new system, application, cloud service or network connection.",
          "Major software, hardware or architecture changes.",
          "Significant security incident or near miss.",
          "Discovery of a serious vulnerability or control failure.",
          "Changes in laws, contracts, organisational mission or information sensitivity.",
          "Changes in suppliers, user populations or operating environment.",
          "Results of audits, tests or periodic reviews.",
        ],
      },
      {
        type: "bullets",
        heading: "Key takeaways",
        items: [
          "Risk assessment and control implementation must be reviewed over time.",
          "Good security practice depends on people, processes and technology.",
          "Management support and clear accountability are critical.",
          "Changes and incidents should trigger reassessment.",
        ],
      },
      {
        type: "bullets",
        heading: "Review questions",
        items: [
          "1. Why is risk management a continuous process?",
          "2. Identify five examples of good security practice.",
          "3. Explain four keys to a successful risk management programme.",
          "4. State five events that should trigger reassessment.",
        ],
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────
  //  TOPIC 7 — INTEGRATED APPLICATION AND PRACTICAL EXERCISES
  // ─────────────────────────────────────────────────────────────────
  {
    number: "7",
    title: "Integrated application and practical exercises",
    sections: [
      {
        type: "text",
        text: "Teaching note: this chapter is an instructional consolidation chapter prepared for the course. It is not one of the five numbered sections in the supplied NIST SP 800-30 (2002).",
      },
      {
        type: "text",
        heading: "7.1 Case study: commercial bank online banking platform",
        text: "A commercial bank operates an online banking platform used by customers to view balances, transfer funds and manage accounts. The platform depends on application servers, databases, network infrastructure, customer devices, staff accounts and third-party services.",
      },
      {
        type: "bullets",
        heading: "System characterisation",
        items: [
          "Assets: customer records, account balances, transaction data, application servers, authentication service and network infrastructure.",
          "Users: customers, bank staff, administrators and third-party service providers.",
          "Mission: provide secure and reliable digital banking services.",
          "Security goals: confidentiality of customer information, integrity of transactions, availability of banking services and accountability for actions.",
        ],
      },
      {
        type: "table",
        heading: "Illustrative risk scenarios",
        headers: ["Scenario", "Vulnerability", "Potential impact", "Possible safeguards"],
        rows: [
          ["Account takeover", "Weak authentication or successful phishing.", "Unauthorised transactions and disclosure of customer data.", "MFA, transaction verification, monitoring and customer awareness."],
          ["Database compromise", "Unpatched software or excessive privileges.", "Data theft, alteration and regulatory consequences.", "Patch management, least privilege, segmentation, encryption and logging."],
          ["Service outage", "Single points of failure or inadequate recovery planning.", "Customers cannot access banking services.", "Redundancy, tested backups, disaster recovery and capacity monitoring."],
          ["Insider misuse", "Excessive access and weak monitoring.", "Fraud, data leakage or unauthorised changes.", "Role-based access, segregation of duties, access reviews and audit trails."],
        ],
      },
      {
        type: "text",
        heading: "Illustrative assessment",
        text: "Students should not assign ratings automatically. They should explain the evidence and assumptions behind each likelihood and impact rating. For example, account takeover may be rated high where phishing is frequent, authentication is weak and monitoring is limited; the rating may change after effective safeguards are introduced.",
      },
      {
        type: "text",
        heading: "7.2 Practical exercise: university examination management system",
        text: "Scenario: a university uses an online examination management system to register students, schedule examinations, store questions, record scores and publish results. Students, lecturers, administrators and ICT personnel have different access needs.",
      },
      {
        type: "bullets",
        heading: "Student tasks",
        items: [
          "1. Describe the system boundary, users, data, hardware, software and external connections.",
          "2. Identify at least five important assets and explain why each matters.",
          "3. Identify at least five threat-sources, including human, natural and environmental examples where relevant.",
          "4. Identify at least five vulnerabilities that could affect the system.",
          "5. List existing controls and classify them as technical, management or operational.",
          "6. Select three threat/vulnerability scenarios and estimate likelihood and impact using stated criteria.",
          "7. Determine risk levels and explain the reasoning behind each rating.",
          "8. Recommend safeguards and identify whether each is preventive, detective or corrective.",
          "9. Prepare a simple implementation plan with responsible persons and target dates.",
          "10. Explain what residual risk may remain after the proposed controls.",
        ],
      },
      {
        type: "table",
        heading: "7.3 Sample safeguard implementation plan",
        headers: ["Risk / action", "Control", "Responsible role", "Target", "Evidence of completion"],
        rows: [
          ["Unauthorised access to results", "Role-based access and periodic access review", "System owner / ICT security team", "Within 30 days", "Approved access matrix and review record"],
          ["Loss of examination data", "Automated backups and restoration testing", "Database administrator", "Within 21 days", "Backup logs and successful restore test"],
          ["Exposure of examination questions", "Restrict access; log downloads; strengthen account security", "Examinations officer / ICT team", "Within 30 days", "Access rules and audit logs"],
          ["Service disruption", "Document recovery procedures and conduct a test", "ICT operations manager", "Within 60 days", "Approved recovery plan and test report"],
        ],
      },
      {
        type: "termlist",
        heading: "7.4 Glossary of important terms",
        items: [
          { term: "Asset", def: "An item, resource or information of value to an organisation." },
          { term: "Control / safeguard", def: "A measure used to reduce risk or protect a system." },
          { term: "Impact", def: "The magnitude of harm resulting from a security event." },
          { term: "Likelihood", def: "The assessed chance that a threat event will occur or exploit a vulnerability." },
          { term: "Residual risk", def: "Risk remaining after controls have been implemented." },
          { term: "Risk assessment", def: "The process of identifying, analysing and evaluating risks." },
          { term: "Risk mitigation", def: "Actions taken to reduce risk to an acceptable level." },
          { term: "Risk register", def: "A record of identified risks, ratings, owners and treatment actions." },
          { term: "SDLC", def: "System development life cycle: the stages through which a system is planned, built, implemented, operated and retired." },
          { term: "Threat-source", def: "A circumstance or event with the potential to cause harm." },
          { term: "Vulnerability", def: "A weakness that may be exploited or accidentally triggered." },
        ],
      },
      {
        type: "bullets",
        heading: "7.5 Revision questions — Section A: short answer",
        items: [
          "1. Define risk management and state its principal goal.",
          "2. List the three major processes of risk management.",
          "3. Name the five phases of the SDLC.",
          "4. Differentiate threat and vulnerability.",
          "5. List four information-gathering techniques used during system characterisation.",
          "6. State the three categories of security controls.",
          "7. Define residual risk.",
        ],
      },
      {
        type: "bullets",
        heading: "Section B: essay questions",
        items: [
          "1. Discuss the importance of cybersecurity risk management to modern organisations.",
          "2. Explain the nine steps of the NIST SP 800-30 risk assessment methodology.",
          "3. Discuss the six risk mitigation options presented in the 2002 NIST guide.",
          "4. Explain how risk management can be integrated into the system development life cycle.",
          "5. Discuss the roles of senior management, system owners, IT security personnel and end users in risk management.",
        ],
      },
      {
        type: "bullets",
        heading: "Section C: practical questions",
        items: [
          "1. Conduct a basic risk assessment of a university student information system.",
          "2. Prepare a risk register containing at least five risks, likelihood ratings, impact ratings and recommended controls.",
          "3. Develop a safeguard implementation plan for the three highest-rated risks in your assessment.",
          "4. Explain how you would evaluate whether the controls you recommended are effective.",
        ],
      },
      {
        type: "text",
        heading: "Conclusion",
        text: "Cybersecurity risk management provides a structured way to protect information systems and the organisational missions they support. The NIST SP 800-30 (2002) guide presents a practical foundation: understand the system, identify threats and vulnerabilities, examine existing controls, determine likelihood and impact, rate risks, recommend safeguards, document findings, implement risk treatment and continually evaluate security.",
      },
      {
        type: "text",
        text: "For cybersecurity professionals, the essential skill is not simply identifying technical weaknesses. It is explaining how those weaknesses could affect organisational objectives, helping decision-makers prioritise action, and ensuring that selected safeguards are implemented and reviewed.",
      },
      {
        type: "text",
        heading: "Lecturer's note",
        text: "Encourage students to justify every risk rating with evidence and clear assumptions. The quality of a risk assessment depends on understanding the organisation and its operating environment — not merely filling in a matrix. Students should also understand that no safeguard guarantees zero risk; residual risk must be documented and managed.",
      },
      {
        type: "text",
        heading: "Source and further reading",
        text: "Primary source: Stoneburner, G., Goguen, A., & Feringa, A. (2002). Risk Management Guide for Information Technology Systems (NIST Special Publication 800-30). National Institute of Standards and Technology. The supplied publication is a July 2002 guide. Its original structure has five numbered sections and appendices; the seven-chapter teaching structure here reorganises those five sections and adds an applied learning chapter. For contemporary cybersecurity programmes, also consult current NIST publications, applicable national requirements and relevant organisational policies.",
      },
    ],
  },
];
