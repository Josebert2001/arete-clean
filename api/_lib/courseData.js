// Compact knowledge base for the Arete AI Tutor.
// Consumed only by api/tutor.js — not bundled into the frontend.

import { courses, getCrossDepartmentalCourses } from '../../src/data/courses.js';
import { loadNotesFor, noteTopicCount } from '../../src/data/lectureNotes/index.js';
import { courses as dataScienceCourses } from '../../src/data/dataScienceCourses.js';

export const COURSE_KNOWLEDGE = `
=== B.Sc. CYBERSECURITY — UNIVERSITY OF UYO — FULL COURSE CATALOGUE ===

── 100 LEVEL · FIRST SEMESTER (17 units) ────────────────────────────────────

GST 111 | Communication in English | 2 units
Skills: reading comprehension, essay writing (expository, argumentative, narrative), grammar (tenses, agreement, punctuation), oral communication, note-taking, academic vocabulary, technical writing.
Textbooks: "Communicating in English" (Aremo, Adetayo & Farinde); "English Grammar in Use" (Raymond Murphy, 5th ed).
Tips: Writing skills affect every other course. Practise timed essays (45 min). Read one news article daily; note unfamiliar words. Keep a grammar-error log.

MTH 111 | General Mathematics I | 2 units
Skills: number systems (real/rational/irrational/complex), algebra, polynomials, indices, logarithms, set theory, Venn diagrams, sequences and series, permutations and combinations, limits and continuity.
Textbooks: "Engineering Mathematics" (K.A. Stroud, 8th ed); "Further Mathematics" (Tuttuh-Adegun et al).
Tips: Do worked examples before attempting exercises. Logarithm rules recur throughout computing — master them now. Use past exam papers.

PHY 111 | General Physics I | 2 units
Skills: vectors, kinematics, Newton's laws, work-energy-power, rotational motion, oscillations, waves (mechanical, sound), thermodynamics, ideal gas laws.
Textbooks: "University Physics" (Young & Freedman, 14th ed); "Physics for Scientists and Engineers" (Serway & Jewett).
Tips: Draw free-body diagrams always. Master unit conversions. Wave concepts underpin signal processing and networking.

PHY 117 | General Practical Physics I | 1 unit
Skills: measurement and error analysis, vernier callipers, micrometer screw gauge, pendulum experiments, Hooke's law, lab report writing.
Tips: Record raw data immediately; never adjust numbers in your lab book. Sig-fig rules matter in the report.

COS 111 | Introduction to Computing Sciences | 3 units
Skills: computer organisation (CPU, memory, I/O), number systems (binary, hex, octal, BCD), Boolean algebra, logic gates, OS concepts (process management, memory, file systems), database fundamentals (ER diagrams, SQL basics), internet basics, computer ethics.
Textbooks: "Computer Organisation and Design" (Patterson & Hennessy); "Introduction to the Theory of Computation" (Sipser).
Tips: Binary/hex conversion is tested across the computing courses — drill it. Draw ER diagrams for database questions; examiners reward structure.

STA 111 | Descriptive Statistics | 3 units
Skills: data collection and sampling, frequency distributions, histograms, measures of central tendency (mean, median, mode), measures of dispersion (variance, standard deviation, range), probability basics, correlation.
Textbooks: "Statistics for Management" (Levin & Rubin); "Fundamentals of Statistics" (Gupta & Kapoor).
Tips: Statistics underpins anomaly detection, modelling and risk quantification — treat it seriously. Learn Excel/LibreOffice Calc for data tasks.

UUY-CSC 111 | Computer Operations | 2 units
Skills: Windows/Linux file management, keyboard shortcuts, Office 365 (Word, Excel, PowerPoint), OneDrive/Google Drive, cloud storage, email etiquette, internet research skills.
Tips: Learn keyboard shortcuts — they save hours. Practise Excel formulas; they are tested in STA and INS courses.

UUY-CSC 112 | Computer Troubleshooting | 2 units
Skills: motherboard components, CPU/RAM identification, HDD vs SSD, power supply, OS installation (Windows/Linux), driver management, peripheral configuration, basic networking troubleshooting (ping, ipconfig, tracert).
Tips: Disassemble and reassemble a PC at least once before the practical exam. Know the POST beep codes.

── 100 LEVEL · SECOND SEMESTER (16 units) ───────────────────────────────────

GST 121 | Nigerian Peoples and Culture | 2 units
Skills: ethnic and linguistic diversity of Nigeria, pre-colonial civilisations, colonisation, federalism, governance structures, cybercrime in the Nigerian context.
Tips: Frame answers in a digital-policy or technology context to score higher — examiners appreciate applied thinking.

COS 121 | Problem Solving — Python | 3 units
Skills: algorithm design, pseudocode, flowcharts, programming fundamentals using Python 3 — variables, control flow, loops, functions, lists, dictionaries, file I/O, basic OOP.
Textbooks: "Python Crash Course" (Eric Matthes, 3rd ed); "Automate the Boring Stuff with Python" (Al Sweigart — free online).
Tips: Code every day, even 20 minutes. The Python interactive programming track on Areté covers COS 121 in full — use it. Typing code yourself beats copy-paste.

MTH 121 | General Mathematics II | 2 units
Skills: trigonometry, differentiation (chain/product/quotient rules), integration (substitution, by parts), differential equations (first and second order), coordinate geometry.
Textbooks: "Engineering Mathematics" (K.A. Stroud); "Calculus" (James Stewart).
Tips: Differential equations appear in signal analysis and modelling — understand them conceptually, not just mechanically.

PHY 121 | General Physics II | 2 units
Skills: electrostatics (Coulomb's law, Gauss's law), electric circuits (Ohm's law, Kirchhoff's laws), capacitance, magnetism, electromagnetic induction, AC circuits, optics (reflection, refraction, interference), modern physics (photoelectric effect, atomic models).
Tips: Kirchhoff's laws are tested in networking hardware courses. Electromagnetic induction underpins data storage.

PHY 128 | General Practical Physics II | 1 unit
Skills: electricity labs (Wheatstone bridge, potentiometer), optics labs (mirrors, lenses), magnetic field mapping, data analysis and graph plotting.

UUY-CYB 121 | Introduction to Computer Networks | 2 units
Skills: OSI model (all 7 layers and their functions), TCP/IP model, IP addressing (IPv4 classes, subnetting, CIDR), MAC addresses, switching and routing fundamentals, DHCP, DNS, HTTP/HTTPS, Wi-Fi (802.11), common ports and protocols.
Textbooks: "Computer Networking: A Top-Down Approach" (Kurose & Ross, 8th ed).
Tips: OSI layer questions are universal in cybersecurity exams — know which protocol lives on which layer. Practice subnetting until it is automatic.

UUY-CYB 123 | Web Authoring and Development | 2 units
Skills: web programming basics (Internet, WWW, protocols), web application architecture and the web development life cycle, HTML (tags, attributes, page structure, lists, tables, forms), CSS (basics, styling, text/font/colour, borders, margin, padding), JavaScript (basics, operators, control statements, event handlers), XML (basics, formatting, viewing, validating documents), intro to web security (XSS, CSRF).
Tips: Inspect every website you visit using browser dev tools. The XSS and CSRF concepts recur throughout the cybersecurity curriculum.

UUY-CYB 122 | Principles and Practice of Information Security | 2 units
Skills: CIA triad (confidentiality, integrity, availability), threat taxonomy, vulnerability vs exploit, authentication methods (passwords, MFA, biometrics), access control models (DAC, MAC, RBAC), security policies and standards, basic cryptography concepts.
Textbooks: "Information Security: Principles and Practice" (Mark Stamp); "Security Engineering" (Ross Anderson, 3rd ed — free online).
Tips: The CIA triad is the foundation of all CYB exams. Memorise the access control models with examples — they appear repeatedly.

── 200 LEVEL · FIRST SEMESTER (15 units) ────────────────────────────────────

GST 212 | Philosophy, Logic and Human Existence | 2 units
Skills: propositional logic (truth tables, connectives), argument validity, fallacies, epistemology, ethics (utilitarianism, deontology, virtue ethics), philosophy of mind, bioethics, cyberethics.
Tips: Truth tables come up in COS 211 boolean logic. Apply ethical frameworks to technology case studies in exam essays.

COS 211 | Computer Programming I — Scientific Programming with MATLAB | 3 units
Skills: scientific problem solving (problem identification, algorithm design, implementation, testing), algorithms and their properties, pseudocode, flowchart symbols and rules, error types (syntax, logical, run-time), programming paradigms; MATLAB variables and data types, operator precedence, relational and logical operators (element-wise vs short-circuit), if/elseif/switch, for and while loops, arrays and matrices (det, inv, eig, transpose), structures, cell arrays and tables, functions, plotting (plot, histogram, bar), OOP with classdef; generative AI and prompt engineering for programmers.
Textbooks: "MATLAB: A Practical Introduction to Programming and Problem Solving" (Stormy Attaway); "Essential MATLAB for Engineers and Scientists" (Hahn & Valentine).
Tips: Taught in MATLAB from the lab manual "Problem Solving and Programming with MATLAB" — the Java track belongs to COS 221, not this course. GNU Octave is a free way to run the listings. Draw the flowchart before coding; know = vs ==, ^ vs .^, & vs &&.

CYB 211 | Introduction to Cybersecurity and Strategy | 2 units
Skills: threat landscape (malware types, social engineering, phishing, ransomware), attack lifecycle, NIST Cybersecurity Framework (Identify, Protect, Detect, Respond, Recover), cybersecurity governance, national and international cybersecurity strategies, zero-trust architecture introduction.
Textbooks: "Cybersecurity Essentials" (Cisco NetAcad); "Cybersecurity and Cyberwar" (Singer & Friedman).
Tips: NIST CSF is a must-know framework — learn all five functions and their subcategories. Expect scenario-based questions asking you to apply the framework.

CYB 213 | Cybercrime, Law and Countermeasures | 2 units
Skills: types of cybercrime (fraud, identity theft, hacking, CSAM), Cybercrimes Act 2015 (Nigeria), EFCC mandate, Budapest Convention on Cybercrime, GDPR principles, digital evidence collection, incident response basics, cyber law enforcement challenges in Nigeria.
Tips: Know the Cybercrimes Act 2015 sections — examiners test specific provisions. The Budapest Convention is the international framework; know which countries signed it.

SEN 211 | Introduction to Software Engineering | 2 units
Skills: SDLC models (waterfall, agile, spiral, RAD), requirements engineering (functional vs non-functional), UML diagrams (use case, class, sequence, activity), software testing (unit, integration, system, UAT, black-box vs white-box), version control (Git basics), Secure SDLC (SAST, DAST, threat modelling).
Textbooks: "Software Engineering" (Ian Sommerville, 10th ed); "Clean Code" (Robert C. Martin).
Tips: UML diagrams are consistently examined. Know the difference between verification and validation. Git is used in practicals — learn add, commit, push, pull, branch, merge.

UUY-CYB 214 | Fundamentals of IoT | 2 units
Skills: IoT architecture (perception, network, application layers), IoT protocols (MQTT, CoAP, Zigbee, Z-Wave, LoRaWAN), microcontrollers (Arduino, Raspberry Pi), IoT in smart homes/cities/health, OWASP IoT Top 10 vulnerabilities, IoT security hardening.
Tips: Know the OWASP IoT Top 10 — questions are almost guaranteed. Understand the difference between MQTT (lightweight pub-sub) and CoAP (RESTful for constrained devices).

UUY-CYB 212 | Ethical Hacking Fundamentals | 2 units
Skills: ethical hacking methodology, reconnaissance (OSINT, Google dorking, WHOIS, Shodan), scanning and enumeration (Nmap, Nessus), vulnerability exploitation basics, OWASP Top 10 (injections, broken auth, XSS, IDOR, security misconfiguration, etc.), penetration testing report writing, legal and ethical boundaries.
Tips: Every step of a pen test requires written authorisation — always state this in exam answers. Know Nmap flags: -sS, -sV, -A, -p. The OWASP Top 10 appears in multiple courses.

── 200 LEVEL · SECOND SEMESTER (16 units) ───────────────────────────────────

ENT 221 | Entrepreneurship and Innovation | 2 units
Skills: entrepreneurial mindset, opportunity identification, business model canvas, market research, competitive analysis, feasibility studies, intellectual property (patents, trademarks, copyright), startup finance, funding options (NIRSAL, NELFUND, angel investors), pitching.
Tips: Relate all answers to technology startups in your own field — it shows applied thinking. Business Model Canvas is a common exam structure question.

COS 221 | Computer Programming II — Java (Advanced) | 3 units
Skills: data structures (linked lists, stacks, queues, binary trees), algorithms (linear/binary search, bubble/selection/insertion/merge/quick sort), Big-O notation (O(1), O(log n), O(n), O(n²)), recursion depth, graph algorithms (BFS, DFS), dynamic programming introduction.
Textbooks: "Data Structures and Algorithm Analysis in Java" (Weiss); "Introduction to Algorithms" (CLRS).
Tips: Big-O is tested in every COS 221 exam — know the complexities of all sorting algorithms. Draw trees and graphs for structural questions; diagrams earn marks.

INS 224 | Systems Analysis and Design | 3 units
Skills: systems thinking, system development life cycle, requirements gathering techniques (interviews, questionnaires, observation, JAD), data flow diagrams (context, level-0, level-1), entity-relationship diagrams, data dictionaries, system feasibility (technical, economic, operational), system testing and acceptance.
Textbooks: "Systems Analysis and Design" (Kendall & Kendall); "Modern System Analysis and Design" (Hoffer et al).
Tips: Draw DFDs level by level — a context diagram always comes first. ER diagrams must show cardinality.

CYB 224 | Information and Big Data Security | 2 units
Skills: data classification frameworks, structured vs unstructured data, big data (5 Vs), encryption at rest and in transit, data loss prevention (DLP), GDPR principles and rights, Nigeria Data Protection Regulation (NDPA/NDPR 2023), cloud data security, data masking and tokenisation.
Tips: Know GDPR's 8 data subject rights. Understand the difference between NDPR 2019 and NDPA 2023. Big data security questions often involve real-world breach scenarios.

CYB 222 | Cybersecurity Innovation and New Technologies | 2 units
Skills: AI/ML in threat detection, adversarial machine learning, blockchain for security, quantum computing threats to cryptography (post-quantum algorithms), cloud security models, zero-trust architecture (BeyondCorp), edge computing security, 5G security, autonomous vehicle security.
Tips: Zero-trust is a major exam topic — understand "never trust, always verify." Know what post-quantum cryptography aims to solve.

UUY-CYB 221 | Network Defense Fundamentals | 2 units
Skills: firewalls (packet filtering, stateful inspection, NGFW), intrusion detection and prevention (IDS vs IPS, Snort rules), VPN (IPSec, SSL/TLS), network segmentation (DMZ, VLANs), Wireshark packet analysis, SIEM concepts (log aggregation, correlation rules, alerts), honeypots.
Tips: Know the difference between IDS (passive, alerts only) and IPS (active, blocks). DMZ architecture is a frequently drawn diagram. Learn basic Wireshark filters.

UUY-CYB 222 | Web and Mobile Applications Security | 2 units
Skills: OWASP Top 10 in depth (A01–A10: injection, broken access, cryptographic failures, XML external entities, security misconfiguration, vulnerable components, auth failures, SSRF, etc.), SQL injection (error-based, blind, time-based), XSS (reflected, stored, DOM), CSRF tokens, API security (REST/GraphQL), JWT vulnerabilities, Android/iOS security models, mobile app penetration testing.
Tips: SQL injection and XSS are the most tested web vulnerabilities. Know both how they work AND how to mitigate them. JWT attacks (none algorithm, algorithm confusion) appear in advanced questions.

── 300 LEVEL · FIRST SEMESTER (16 units) ────────────────────────────────────

GST 312 | Peace and Conflict Resolution | 2 units
Skills: conflict theory, conflict types, negotiation and mediation, post-conflict reconstruction, information warfare, cyber conflict as a form of modern conflict, disinformation and propaganda.
Tips: Frame answers with Nigerian/African examples. Cyber-conflict questions bridge to the security courses.

CSC 319 | Artificial Intelligence | 2 units
Skills: state-space search (BFS, DFS, A*, heuristics), knowledge representation (predicate logic, semantic nets, frames), expert systems (inference engines, rule bases), machine learning (supervised, unsupervised, reinforcement), neural networks (perceptrons, backpropagation, activation functions), NLP basics, AI ethics and bias.
Textbooks: "Artificial Intelligence: A Modern Approach" (Russell & Norvig, 4th ed).
Tips: AI search algorithms are very commonly examined — trace A* step by step. AI ethics recurs in later courses and in exam essays.

CYB 311 | Cryptography Techniques, Algorithms and Applications | 2 units
Skills: classical ciphers (Caesar, Vigenère, one-time pad), symmetric encryption (DES, 3DES, AES — modes: ECB, CBC, CTR, GCM), asymmetric encryption (RSA — key generation, encryption, signing), Diffie-Hellman key exchange, elliptic curve cryptography (ECC), hash functions (MD5, SHA-1, SHA-256, SHA-3), digital signatures, certificates, PKI, TLS/SSL handshake, steganography basics.
Textbooks: "Cryptography and Network Security" (Stallings, 8th ed); "Introduction to Modern Cryptography" (Katz & Lindell).
Tips: RSA key generation steps (choose p & q, compute n and φ(n), find e and d) are a guaranteed exam question. Know AES modes and which are authenticated (GCM). SHA-256 collision resistance matters for blockchain.

CYB 312 | Biometrics Security | 2 units
Skills: biometric modalities (fingerprint, face, iris, retina, voice, gait, keystroke dynamics), biometric system architecture, accuracy metrics (FAR, FRR, EER, CRR), liveness detection, spoofing attacks and anti-spoofing, multimodal biometrics, biometric data privacy (GDPR Art. 9 special category), biometric applications in e-passport, mobile unlock, border control.
Tips: FAR, FRR, and EER definitions are tested — know what each measures and the trade-off between them. Liveness detection is an exam hot topic.

CYB 313 | Cybersecurity Risks Analysis, Challenges and Mitigation | 2 units
Skills: risk concepts (threat, vulnerability, impact, likelihood), quantitative risk analysis (ALE = ARO × SLE), qualitative risk (risk matrices), risk treatment (accept, mitigate, transfer, avoid), threat modelling (STRIDE, DREAD, PASTA, attack trees), NIST Risk Management Framework, ISO 27005, BCP and disaster recovery (RTO, RPO), security controls taxonomy (preventive, detective, corrective, compensating).
Textbooks: "Risk Management Framework" (NIST SP 800-37).
Tips: ALE formula is always examined — practise calculations. Know the four risk treatment options with examples. STRIDE mnemonic: Spoofing, Tampering, Repudiation, Information disclosure, DoS, Elevation of privilege.

UUY-CYB 314 | Information Security Models | 2 units
Skills: formal access-control models — Bell-LaPadula (confidentiality), Biba (integrity), Brewer-Nash/Chinese Wall, Clark-Wilson, Access Control Lists, capability-based security and Object-Capability Model, Context-Based Access Control, Graham-Denning, Harrison-Ruzzo-Ullman (HRU), Lattice-Based Access Control, Mandatory Access Control, Multi-Level Security, non-interference security, Role-Based Access Control, Take-Grant protection model, protection rings, High-Water Mark model.
Tips: Contrast Bell-LaPadula ("no read up, no write down") with Biba (the reverse) — a guaranteed exam pairing. Know which model addresses which property (confidentiality, integrity, or conflict of interest).

UUY-CYB 315 | Lab for Cyber Attacks and Vulnerability Testing | 2 units
Skills: Kali Linux toolset, Metasploit framework (auxiliary, exploit, post modules; msfconsole commands), Nessus/OpenVAS vulnerability scanning, Burp Suite (proxy, scanner, repeater, intruder), password cracking (John the Ripper, Hashcat, rainbow tables), privilege escalation techniques, reporting findings.
Tips: Always mention authorisation and scope in practical/essay answers. Metasploit workflow: use auxiliary/exploit → set RHOSTS/LHOST → run. Burp Suite is the standard web app testing tool.

UUY-CYB 316 | Database Management and Control Systems | 2 units
Skills: enterprise database security issues, installing a typical database product, security architecture and OS security principles, administration of users/profiles/password policies, privileges and roles, database application security models, database auditing models and practice.
Tips: Roles/privileges follow the same access-control logic as UUY-CYB 314 — connect them. SQL injection prevention from CYB 224 applies directly here.

── 300 LEVEL · SECOND SEMESTER — SIWES (15 units) ──────────────────────────

CYB 311 | SIWES I (Student Industrial Work Experience Scheme) | 3 units
Three-month placement in a cybersecurity, IT, or technology organisation during the 200L long break. Supervised work experience with a logbook and a defended report at the end.
Tips: Keep a detailed daily logbook from day one. Your supervisor's assessment is a significant portion of your grade. Identify one real security challenge at your workplace and document it for your report.

CYB 312 | SIWES II (Student Industrial Work Experience Scheme) | 3 units
The second, more advanced placement during the 300L long break, building on SIWES I with additional practical cybersecurity experience and a defended report.
Tips: Aim for greater responsibility than SIWES I — SOC analyst duties, incident response participation, or independent mini-investigations.

CYB 313 | Report Writing | 3 units
Professional and technical report writing documenting the SIWES I and II placements: structure, clarity, figures/tables, referencing, and defending a written report before a panel.
Tips: Draft this alongside your placements rather than after — details fade fast. Use your ITF SIWES logbook as raw source material.

CYB 314 | Mini Project | 3 units
Small-scale research or development project to prepare for the final year project. Choose a cybersecurity topic, conduct literature review, and produce a technical report.

CYB 399 | Seminar | 3 units
Student-led presentation on a current cybersecurity topic. Assessed on content quality, depth, presentation delivery, and ability to answer questions.

── 400 LEVEL · FIRST SEMESTER (16 units) ────────────────────────────────────

CYB 411 | Systems Vulnerability Assessment and Testing | 2 units
Skills: CVE/CVSS scoring (CVSS v3.1 — base, temporal, environmental metrics), vulnerability assessment vs penetration testing, automated scanning (Nessus, OpenVAS, Qualys), manual testing methodology, exploit verification, false positive analysis, remediation prioritisation, professional report writing (executive summary, technical findings, risk rating, recommendations).
Tips: Know CVSSv3 scoring components and how to calculate base scores. The difference between vulnerability assessment (find) and pen testing (find + exploit + report) is a common question.

CYB 412 | Steganography — Access Methods and Data Hiding | 2 units
Skills: steganography vs cryptography, spatial domain techniques (LSB substitution, bit-plane complexity), frequency domain (DCT-based, JPEG steganography), audio steganography (echo hiding, phase coding), network steganography (covert channels in IP headers, TCP timestamps), text steganography (whitespace, synonym substitution), steganalysis (visual attack, RS analysis, chi-square test, machine learning), forensic extraction tools (StegHide, OpenStego, Stegsolve).
Tips: Know the difference between steganography (hide existence of message) and cryptography (hide content). LSB insertion is the classic spatial domain technique — be able to explain it step by step.

CYB 413 | Cyber Threat Intelligence and Cyber Conflict | 2 units
Skills: intelligence cycle (planning, collection, processing, analysis, dissemination, feedback), threat intelligence types (strategic, tactical, operational, technical), MITRE ATT&CK framework (tactics, techniques, sub-techniques, procedures), indicator of compromise (IOC) types (IP, hash, domain, YARA rules), threat actor taxonomy (nation-state APTs, hacktivists, cybercriminals, insider threats), OSINT tools (Maltego, Shodan, TheHarvester, VirusTotal, Censys), cyber conflict and international law (Tallinn Manual).
Textbooks: "The Threat Intelligence Handbook" (CrowdStrike — free online); MITRE ATT&CK documentation.
Tips: Learn at least 5 APT groups (Lazarus, APT28/Fancy Bear, APT41, Cozy Bear, Charming Kitten) and their attributed nation-states. MITRE ATT&CK phases must be memorised for exam questions.

CYB 414 | Cloud Computing Security | 2 units
Skills: cloud service models (IaaS, PaaS, SaaS) and responsibility matrix, deployment models (public, private, hybrid, multi-cloud), cloud IAM (identity federation, RBAC, ABAC, least privilege), encryption in cloud (key management, KMS, HSM), cloud security posture management (CSPM), container and serverless security, MITRE ATT&CK for Cloud, cloud compliance (ISO 27017, SOC 2, FedRAMP), major cloud providers (AWS, Azure, GCP) security features.
Tips: The shared responsibility model is always examined — know exactly what the provider vs customer is responsible for in IaaS vs SaaS. Cloud IAM misconfiguration is the #1 cloud breach cause.

COS 411 | Research Methodology and Technical Report Writing | 3 units
Skills: research design (exploratory, descriptive, explanatory), quantitative vs qualitative methods, literature review and citation (APA 7), hypothesis formation and testing, data collection (surveys, interviews, observation), statistical analysis for research (correlation, regression basics), technical report structure (abstract, introduction, methodology, results, discussion, conclusion), academic integrity and plagiarism.
Tips: Your FYP (CYB 497/498) depends entirely on these skills. Master APA 7 citation format. The abstract is a 150–250 word standalone summary — practice writing them.

CYB 497 | Final Year Project I | 3 units
First semester of the two-semester FYP. Deliverables: topic approval form, comprehensive literature review, problem statement, objectives, research methodology, preliminary implementation or prototype.
Tips: Choose a topic early. A focused, feasible topic scores higher than an ambitious one you cannot complete. Document everything as you go — your logbook is evidence of progress.

UUY-CYB 411 | Business Intelligence in Small and Medium-Scale Enterprises (BISME) | 2 units
Skills: data warehousing concepts (OLAP vs OLTP, star schema, snowflake schema), ETL (extract, transform, load), BI tools (Power BI, Tableau, Excel pivot tables), KPI design, data storytelling and visualisation, cybersecurity BI (threat dashboards, security metrics), BI tool security (row-level security, audit logs).
Tips: Learn to build a basic Power BI or Tableau dashboard before the practical exam. Data storytelling — presenting insights clearly — is assessed in the viva.

── 400 LEVEL · SECOND SEMESTER (15 units) ───────────────────────────────────

ENT 321 | Venture Creation | 2 units
Skills: business plan development, company registration (CAC Nigeria, online process), funding sources (NIRSAL, NELFUND, TEF, angel investors, VCs), intellectual property for tech startups (software copyright, trade secrets, patents), growth strategies, social entrepreneurship, pitch deck design.
Tips: Know the CAC registration process step by step — it is specifically tested. Relate every answer to a technology startup context from your own field.

CYB 421 | Ethical Hacking and Reverse Engineering | 2 units
Skills: advanced penetration testing methodology, exploit development (buffer overflow basics — stack layout, EIP control, shellcode), return-oriented programming (ROP) introduction, reverse engineering tools (Ghidra, IDA Free, x64dbg, strings, ltrace/strace), malware analysis (static: PE headers, strings, imports; dynamic: sandbox analysis, process monitor, network captures), antivirus evasion concepts, advanced post-exploitation, lateral movement, persistence mechanisms.
Tips: Buffer overflow mechanics — understand the stack layout, EIP overwrite, and NOP sled. Ghidra is the free NSA tool — know its decompilation workflow.

CYB 422 | Deep and Dark Web Security | 2 units
Skills: surface/deep/dark web definitions, Tor network (onion routing, relay types: guard, middle, exit), .onion hidden services, dark web marketplaces (history: Silk Road), OSINT on the dark web (Ahmia, dark web search engines), law enforcement techniques (takedowns, deanonymisation), I2P and Freenet comparison, legal dark web use cases (journalism, privacy), cybercriminal infrastructure, cryptocurrency tracing.
Tips: Know the three types of Tor relays and their roles. The definition distinction between deep web (indexed vs not indexed) and dark web (requires special software) is almost always examined.

CYB 423 | Digital Forensics and Investigation Methods | 2 units
Skills: forensic principles (Locard's exchange, chain of custody, admissibility), write-blockers and forensic imaging (dd, FTK Imager, dcfldd), file system forensics (NTFS artefacts: MFT, $LogFile, prefetch; EXT4 inodes), memory forensics (Volatility framework: pslist, cmdline, malfind, netscan), network forensics (pcap analysis, Wireshark, NetworkMiner, NetFlow), email forensics (header analysis, X-Originating-IP), mobile forensics (iOS/Android extraction, Cellebrite), malware forensics, report writing and expert witness testimony.
Textbooks: "The Art of Memory Forensics" (Ligh et al); "File System Forensic Analysis" (Carrier).
Tips: Chain of custody is the legal foundation — one break can make evidence inadmissible. Know Volatility commands: pslist, pstree, malfind, cmdline, netscan, dumpfiles.

CYB 498 | Final Year Project II | 3 units
Completion semester. Full implementation, testing, documentation, thesis submission, and oral defence (viva voce).
Tips: Practise your 10-minute oral presentation until it is effortless. Expect 3–5 technical questions about your methodology and findings. Have your code, experiments, and results ready to demonstrate.

UUY-CYB 424 | Enterprise Security and Information Assurance | 2 units
Skills: information security principles, governance and risk management, security architecture and design, end-to-end e-business/cyber-environment security including data-centre and access security, the five information security phases (inspection, protection, detection, reaction, reflection), server/application security, VLANs, secure access and financial transaction techniques, backup and disaster recovery, software development security, law/investigations/ethics.
Tips: The five information security phases are exam-critical — memorise the sequence. Database Management and Control Systems (formerly taught here) has moved to UUY-CYB 316 at 300L1.

UNIUYO-CYB 425 | VoIP and Multimedia Security | 2 units
Skills: multimedia elements and storage formats, streaming traffic techniques, VoIP network architecture and call-control protocols (H.323, SIP, MGCP), NAT/firewall impact on call setup, SIP NAT traversal (STUN, TURN, ICE), VoIP risks/threats/vulnerabilities, cryptographic protocols for VoIP, VoIP management tools and best practices.
Tips: Draw the SIP call-setup flow from memory. Understand why NAT breaks VoIP before learning STUN/TURN/ICE as the fix. Connect VoIP encryption back to CYB 311 (Cryptography).
`;

export const MODULE_KNOWLEDGE = `
=== INTERACTIVE PROGRAMMING TRACKS — FULL MODULE CATALOGUE ===

── JAVA TRACK (COS 221) — 13 modules ────────────────────────────────────────

Module 01 | Java Foundations — Variables, Data Types & Hello World
Theory: What is Java | JVM and "Write Once Run Anywhere" | Structure of a Java program (class, main method) | Primitive data types (int, double, String, boolean, char) | Variable declaration and initialisation | Taking user input with Scanner
Code examples cover: HelloWorld, variable declarations, Scanner-based greeter.
Practice questions on: choosing correct data type | System.out.println vs print | valid variable declarations | Scanner nextLine vs next
Mini Project: Student Info Greeter — reads name, age, GPA and prints a formatted profile.

Module 02 | Control Flow — Decisions and Boolean Logic
Theory: What is control flow | Boolean logic (&&, ||, !) | if, else-if, else chains | switch statement and fall-through | Ternary operator | Nested conditionals
Code examples cover: grade classifier, day-of-week switch.
Practice questions on: && operator truth table | break in switch | evaluation order of conditions
Mini Project: University Grade Calculator — reads exam scores and outputs letter grades and class (1st, 2:1, etc.).

Module 03 | Loops — for, while, do-while
Theory: Why loops exist | for loop syntax and flow | while loop | do-while (always runs at least once) | break and continue | Nested loops
Code examples cover: counting loops, input validation, multiplication tables.
Practice questions on: iteration count | do-while guarantee | i++ vs ++i | break exits innermost loop only
Mini Project: Multiplication Table Generator — takes a number and prints its table.

Module 04 | Arrays — Single and Multi-dimensional
Theory: What is an array | Zero-based indexing | Fixed size constraint | Array length property | Iterating with enhanced for-each loop | 2D arrays | Common array errors (ArrayIndexOutOfBoundsException)
Code examples cover: score storage, 2D matrix operations.
Practice questions on: last element index (length-1) | .length property | fixed vs dynamic size | initialisation syntax
Mini Project: Student Score Analyser — stores 5 scores, finds highest, lowest, average.

Module 05 | Methods — Defining, Calling, Recursion
Theory: What is a method | Method signature (access, return type, name, parameters) | void vs return type | Method overloading | Variable scope (local vs instance) | Recursion and base case | Stack overflow risk
Code examples cover: math utilities, recursive factorial, overloaded area methods.
Practice questions on: void meaning | overloading vs overriding | base case requirement | scope errors
Mini Project: Math Utility Class — methods for factorial, power, isPrime, GCD.

Module 06 | OOP Part 1 — Classes, Objects, Constructors, Encapsulation
Theory: What is OOP | Class is the blueprint; object is the instance | Constructor (no return type, same name as class) | Encapsulation with private fields and public getters/setters | The this keyword | Default vs parameterised constructors
Code examples cover: BankAccount class, Person class with validation in setters.
Practice questions on: class vs object | constructor purpose | private + getter/setter pattern | this disambiguation
Mini Project: BankAccount Class — deposit, withdraw, getBalance with validation.

Module 07 | OOP Part 2 — Inheritance, Polymorphism, Interfaces
Theory: Inheritance (extends keyword) | Method overriding and @Override | super() call | Polymorphism — one interface, multiple behaviours | Abstract classes (cannot be instantiated) | Interfaces (implements, default methods) | Single inheritance restriction in Java
Code examples cover: Animal → Dog/Cat hierarchy, Shape abstract class with area().
Practice questions on: extends keyword | @Override annotation | abstract vs interface | single inheritance
Mini Project: Animal Hierarchy — Animal base, Dog/Cat/Bird subclasses with overridden speak() and move().

Module 08 | Exception Handling — try, catch, finally, Custom Exceptions
Theory: What is an exception | Checked vs unchecked exceptions | try-catch block flow | Multiple catch blocks | finally always runs | throw keyword | throws in method signature | Creating custom exception classes
Code examples cover: divide-by-zero catch, custom InsufficientFundsException.
Practice questions on: finally guarantee | ArithmeticException trigger | throws in signature | checked vs unchecked
Mini Project: Safe Calculator — validates input, catches divide-by-zero, logs errors to file.

Module 09 | Collections — ArrayList, HashSet, HashMap
Theory: Why the Collections Framework exists | ArrayList (ordered, allows duplicates, dynamic size) | HashSet (unordered, no duplicates) | HashMap (key-value pairs, O(1) average lookup) | Generics for type safety | Iterating with for-each and iterators
Code examples cover: student list management, HashSet dedup, grade lookup with HashMap.
Practice questions on: HashSet rejection of duplicates | HashMap.get() | ArrayList vs array | generics purpose
Mini Project: Student Records Manager — CRUD operations on ArrayList<Student>.

Module 10 | Files and Threads
Theory: File handling (FileWriter, BufferedWriter, FileReader, BufferedReader) | Append mode | Reading line by line | What is a thread | Thread lifecycle (new, runnable, running, blocked, terminated) | Extending Thread vs implementing Runnable | start() vs run() | Synchronisation and race conditions
Code examples cover: file writing with append, two-thread counter with and without synchronisation.
Practice questions on: FileWriter second arg for append | t.start() launches new thread | t.run() runs in same thread | synchronized prevents race conditions
Mini Project: Activity Logger — logs timestamped events to file; background thread monitors inactivity.

Module 11 | Strings and StringBuilder
Theory: String is a class, not a primitive | String pool and immutability | Common String methods (length, charAt, substring, indexOf, toUpperCase, toLowerCase, trim, split, replace, contains) | equals() vs == | StringBuilder for mutable strings (performance in loops) | String.format()
Code examples cover: palindrome checker, word count, StringBuilder concatenation loop.
Practice questions on: equals() vs == | substring(start, end) — end exclusive | StringBuilder performance | String immutability means new object on modification
Mini Project: Text Analyser — reads a paragraph, counts words, finds most common character, reverses.

Module 12 | JDBC — Database Connectivity
Theory: What is JDBC | Four-step pattern (load driver, get connection, create statement, execute) | PreparedStatement vs Statement (SQL injection prevention) | ResultSet navigation with next() | CRUD operations (INSERT, SELECT, UPDATE, DELETE) | Closing resources with try-with-resources
Code examples cover: connection setup, parameterised INSERT, SELECT with ResultSet loop.
Practice questions on: PreparedStatement prevents injection | rs.next() cursor advance | try-with-resources | WHERE clause for update/delete
Mini Project: Student Database App — connects to SQLite, stores and retrieves student records.

Module 13 | GUI Programming — Swing and NetBeans Designer
Theory: What is a GUI | Event-driven programming | Common Swing components (JFrame, JPanel, JLabel, JTextField, JButton, JComboBox, JTable) | Layout managers (FlowLayout, BorderLayout, GridLayout, GridBagLayout) | ActionListener with lambda | NetBeans GUI designer (drag-and-drop, generate code view) | setVisible(true) to display window
Code examples cover: simple frame setup, button click event, form with validation.
Practice questions on: setVisible(true) purpose | addActionListener for clicks | GridLayout(rows, cols) | JTextField.getText()
Mini Project: GUI Grade Calculator — form inputs for scores, button calculates and displays result in JLabel.

── PYTHON TRACK (COS 121) — 12 modules ───────────────────────────────────────

Module 01 | Python Foundations — Variables, Input, Output
Theory: What is Python | Dynamic typing | Variables and data types (int, float, str, bool) | print() with f-strings and formatting | type() function | Getting user input with input() (always returns str) | Arithmetic operators | Casting (int(), float(), str())
Code examples cover: profile card, BMI calculator, age from birth year.
Practice questions on: type() return for 3.14 | % modulus operator | input() returns str | valid f-string syntax
Mini Project: Personal Profile Card — reads name, level, department; prints formatted card.

Module 02 | Control Flow — if, elif, else
Theory: if/elif/else chains | Comparison operators (==, !=, <, >, <=, >=) | Logical operators (and, or, not) | Truthy and falsy values (0, "", [], None, {} are falsy) | Nested conditionals | Short-circuit evaluation
Code examples cover: grade calculator, even/odd checker, login simulator.
Practice questions on: and requires both True | falsy values list | not True = False | = assignment vs == comparison
Mini Project: University Grade Calculator — takes percentage, outputs letter grade and class.

Module 03 | Loops — for, while, range
Theory: for loop with range() | range(start, stop, step) — stop is exclusive | while loop | break exits loop | continue skips to next iteration | enumerate() yields (index, value) | Nested loops | List comprehension preview
Code examples cover: range patterns, while with break, enumerate usage.
Practice questions on: range(3, 8) produces 3 to 7 | break exits entire loop | enumerate yields tuples | nested loop iteration count
Mini Project: Multiplication Table Generator — prints table for given number.

Module 04 | Functions — def, Scope, Lambda
Theory: Defining and calling functions | Parameters vs arguments | Default parameter values | *args for variable positional args | **kwargs for variable keyword args | Return vs None | Global and local scope | Lambda (anonymous) functions | Higher-order functions (map, filter, sorted with key)
Code examples cover: greet with default, *args sum, lambda sort key.
Practice questions on: function with no return → None | *args collects positional args | lambda syntax | scope lookup order (LEGB)
Mini Project: Math Utility Module — functions for factorial, is_prime, GCD, fibonacci.

Module 05 | Lists and Tuples
Theory: List creation and indexing | Negative indexing | Slicing [start:stop:step] | Common list methods (append, insert, remove, pop, sort, reverse, index, count) | List comprehensions | 2D lists | Tuples — immutable ordered sequences | When to use tuple vs list
Code examples cover: score manager, 2D grid, list comprehension filter.
Practice questions on: negative index -1 is last | lists mutable, tuples immutable | append() adds to end | sort() mutates, sorted() returns new
Mini Project: Student Score Analyser — stores scores in list, finds stats.

Module 06 | Dictionaries and Sets
Theory: Dictionary creation (key: value pairs) | Accessing values with [] and .get(default) | Adding, updating, deleting keys | Dictionary methods (.keys(), .values(), .items()) | Iterating over dictionaries | Set creation | Set operations (union |, intersection &, difference -, symmetric difference ^) | Frozenset
Code examples cover: student grade dict, word frequency counter, set operations.
Practice questions on: .get() returns default instead of KeyError | & = intersection | set() creates empty set (not {}) | dict.items() returns tuples
Mini Project: Word Frequency Counter — reads paragraph, counts each word, finds top 5.

Module 07 | String Methods
Theory: Strings are immutable sequences | Case methods (upper, lower, title, swapcase) | Whitespace (strip, lstrip, rstrip) | Search (find returns index or -1, in operator, startswith, endswith) | split() and join() | replace() | f-strings and format() | String slicing
Code examples cover: username validator, title formatter, CSV parser with split.
Practice questions on: split() with no arg splits on whitespace | find() returns -1 not None | immutability — must reassign | join() takes iterable
Mini Project: Text Analyser — counts chars, words, sentences, palindrome check.

Module 08 | OOP Part 1 — Classes and Objects
Theory: Class definition with class keyword | __init__ constructor | self refers to instance | Instance attributes vs class attributes | Instance methods | __str__ for string representation | __repr__ | Dunder (magic) methods overview
Code examples cover: Book class, Student class with GPA calculation.
Practice questions on: __init__ runs on object creation | self is first parameter | class attrs shared, instance attrs unique | __str__ return value
Mini Project: Library Book System — Book class with borrow/return tracking.

Module 09 | OOP Part 2 — Inheritance and Polymorphism
Theory: Inheritance with class Child(Parent) | super().__init__() for parent constructor | Method overriding | Polymorphism — same method name, different behaviour | Multiple inheritance and MRO | @property decorator for computed attributes | @staticmethod and @classmethod | Abstract classes with abc module
Code examples cover: Employee → FullTime/PartTime, Shape → Circle/Rectangle.
Practice questions on: super().__init__() purpose | polymorphism — method called depends on actual object type | @property usage | abc.ABC for abstract classes
Mini Project: Employee Payroll System — FullTime (salary), PartTime (hours × rate) with overridden pay().

Module 10 | File Handling
Theory: open(file, mode) — modes: r, w, a, rb, wb | Reading (read(), readline(), readlines()) | Writing (write(), writelines()) | with statement auto-closes file | os.path (exists, join, dirname, basename) | CSV handling with csv module | JSON with json module
Code examples cover: reading a file line by line, writing with append, CSV reader.
Practice questions on: "w" mode overwrites; "a" appends | with block auto-closes on exit or exception | readlines() returns list of strings | json.dumps vs json.dump (string vs file)
Mini Project: Student Records File Manager — saves and loads student data from JSON file.

Module 11 | Exception Handling
Theory: What is an exception | try / except / else / finally structure | except Exception as e | Catching multiple exceptions | raise to throw manually | Custom exception classes (inherit from Exception) | Common exceptions (ValueError, TypeError, KeyError, IndexError, FileNotFoundError, ZeroDivisionError)
Code examples cover: file read with multiple exceptions, custom InsufficientFundsError.
Practice questions on: ValueError on int("hello") | else block runs only if no exception raised | finally always runs | raise re-throws after logging
Mini Project: Robust Calculator — validates all input, custom exceptions, logs errors.

Module 12 | Modules and Standard Library
Theory: What is a module | import module and from module import name | import module as alias | Creating your own module | Standard library highlights (math, random, datetime, os, sys, re, json, csv, itertools) | pip package manager | Virtual environments (venv)
Code examples cover: math and random usage, datetime operations, regex basics.
Practice questions on: import math as m allows m.sqrt() | pip install adds third-party packages | math.floor() rounds down | re.findall() returns list of matches
Mini Project: Mini Python Toolkit — command-line tool combining random password generator, text stats, and date calculations.

── C TRACK (Systems Programming) — 12 modules ───────────────────────────────

Module 01 | C Foundations — Hello World and Compilation
Theory: What is C | Compiled vs interpreted languages | The compilation pipeline (preprocessing → compilation → assembly → linking) | gcc command | Structure of a C program (#include, main(), return 0) | printf() and format specifiers (%d, %f, %c, %s, %ld, %lf) | Comments
Code examples cover: Hello World, multiple printf format specifiers.
Practice questions on: gcc compile command | #include <stdio.h> purpose | %d for int | return 0 signals success
Mini Project: Personal Profile Card — reads name and prints formatted output.

Module 02 | Variables and Data Types
Theory: Primitive types (int, float, double, char, long, short, unsigned) | sizeof() operator | Variable declaration, initialisation, assignment | Constants (const keyword and #define) | scanf() with & address-of | printf/scanf format specifiers | Undefined behaviour from uninitialised variables
Code examples cover: data type sizes, student details input.
Practice questions on: double for decimal precision | scanf needs & for non-pointer | uninitialised variable has garbage value | %lf for double in scanf
Mini Project: Student Details Collector — reads name, age, GPA; prints formatted summary.

Module 03 | Operators
Theory: Arithmetic (+, -, *, /, %) | Integer division truncates | Assignment operators (=, +=, -=, *=, /=, %=) | Relational (==, !=, <, >, <=, >=) | Logical (&&, ||, !) | Bitwise (&, |, ^, ~, <<, >>) | sizeof | Type casting | Ternary (?:)
Code examples cover: modulo patterns, bitwise flag operations, type cast.
Practice questions on: 15 % 4 = 3 | (double)7/2 = 3.5 (not 3) | ^ is XOR not power | 5 << 2 = 20 (multiply by 4)
Mini Project: Bitwise Permission Checker — uses bit flags to represent read/write/execute permissions.

Module 04 | Control Flow
Theory: if / else if / else | Common bug: = assignment vs == comparison in condition | switch statement with break | Fall-through behaviour (missing break) | Nested conditionals | Ternary operator | goto (exists but avoid)
Code examples cover: grade classifier, day switch, nested range checks.
Practice questions on: = in if condition is assignment (non-zero is true) | missing break causes fall-through | 0 is only false value in C | switch on int or char only
Mini Project: University Grade and GPA Calculator.

Module 05 | Loops
Theory: for loop (init; condition; update) | while loop | do-while (always runs once) | break exits innermost loop | continue skips to next iteration | Nested loops | Infinite loop patterns | Loop variable scope
Code examples cover: sum accumulator, input validation with while, nested pattern.
Practice questions on: for(i=0; i<5; i++) runs 5 times | do-while guarantee | break exits only innermost | loop variable undefined after loop
Mini Project: Number Pattern Printer — prints triangle patterns with nested loops.

Module 06 | Functions
Theory: Function definition syntax (return type, name, parameters) | Function prototypes (forward declaration) | Calling functions | Pass by value — changes inside function don't affect caller's variable | Return values | Recursion | Base case | Stack overflow from missing base case | Multiple return paths
Code examples cover: factorial recursive, binary search iterative, prototypes at top of file.
Practice questions on: prototype needed before use | pass by value copies variable | base case stops recursion | return type must match declaration
Mini Project: Math Utility Library — power, factorial, GCD, isPrime as separate functions with prototypes.

Module 07 | Arrays and Strings
Theory: Array declaration int arr[5] | Zero-based indexing | Array name is pointer to first element | No bounds checking (undefined behaviour on overflow) | 2D arrays | Strings are char arrays with null terminator '\0' | String literals | string.h functions (strlen, strcpy, strcat, strcmp, strncpy) | scanf("%s") stops at whitespace — use fgets for full lines
Code examples cover: score array with statistics, string reverse, strcmp comparison.
Practice questions on: first element at index 0 | null terminator '\0' at end | strlen excludes null byte | strcmp returns 0 for equal strings
Mini Project: Student Name and Score Database — parallel arrays for names and scores.

Module 08 | Pointers
Theory: Memory addresses | & address-of operator | * dereference operator | Pointer declaration int *ptr | Pointer assignment and dereferencing | Pointer arithmetic (ptr+1 advances by sizeof(type)) | Pointers and arrays (arr is &arr[0]) | NULL pointer | Dangling pointers | void pointer | Passing pointer to function (simulates pass by reference)
Code examples cover: swap via pointers, array traversal with pointer arithmetic.
Practice questions on: & returns address | * dereferences to value | ptr+2 advances by 2×sizeof(type) | NULL = address 0
Mini Project: Pointer-Based Array Statistics — pass array and size to functions via pointers, compute min/max/avg.

Module 09 | Structs and Enums
Theory: struct definition | Accessing members with . | typedef struct for cleaner syntax | Array of structs | Pointer to struct with -> operator | Nested structs | enum definition | Enum auto-increments from 0 | Using enums for readability
Code examples cover: Student struct, linked node, enum for days/status.
Practice questions on: . accesses struct members | -> for pointer-to-struct members | typedef removes need for struct keyword | enum values auto-assigned from 0
Mini Project: Student Records System — array of Student structs with add/search/display.

Module 10 | File Handling
Theory: FILE* pointer | fopen(filename, mode) — modes: "r", "w", "a", "rb", "wb" | fclose() | fprintf() and fscanf() | fgets() safer than fscanf for strings | fread() and fwrite() for binary | feof() and ferror() | Returning NULL on fopen failure — always check | rewind() and fseek()
Code examples cover: writing a text file, reading line by line, binary struct write.
Practice questions on: fopen returns NULL on failure | "w" creates or truncates | fgets reads up to n-1 chars | binary mode needed for non-text data
Mini Project: Student Records File System — saves struct array to binary file, reloads on next run.

Module 11 | Dynamic Memory Allocation
Theory: Stack vs heap memory | malloc(bytes) — allocates uninitialized | calloc(n, size) — allocates zeroed memory | realloc(ptr, newsize) — resize | free(ptr) — release memory | Memory leaks | Double free undefined behaviour | Valgrind for leak detection | Always assign realloc to temp pointer first
Code examples cover: dynamic int array, resizable student list.
Practice questions on: calloc zeroes memory; malloc does not | realloc to temp to avoid lost pointer on failure | double-free is undefined behaviour | free does not set pointer to NULL automatically
Mini Project: Dynamic Student Roster — grows automatically with realloc as students are added.

Module 12 | The C Preprocessor and Multi-file Projects
Theory: #define for constants and function-like macros | Macro pitfalls (always parenthesise arguments) | #include <system.h> vs "local.h" | Include guards (#ifndef, #define, #endif) | #ifdef, #else, #endif for conditional compilation | Predefined macros (__FILE__, __LINE__, __DATE__, __func__) | Separate compilation (multiple .c files) | Header files (.h) with declarations | Linking object files with gcc
Code examples cover: multi-file project layout, include guards, SQUARE(x) macro.
Practice questions on: macros need parentheses to avoid operator precedence bugs | <> for system headers | #ifndef prevents double-include | __LINE__ expands to current line number
Mini Project: Multi-File C Project — main.c, utils.c, utils.h with include guards and shared constants.
`;

// ─────────────────────────────────────────────────────────────────────────────
//  Derived indexes and lookups for the agentic tutor.
//  The indexes go into the system prompt (compact); the lookup functions back
//  the getCourseOutline / getModuleDetail tools, which fetch full detail from
//  the knowledge strings above on demand.
// ─────────────────────────────────────────────────────────────────────────────

function extractIndexLines(knowledgeText) {
  return knowledgeText
    .split('\n')
    .filter(line =>
      line.startsWith('===') ||
      line.startsWith('──') ||
      /\|.*\|\s*\d+\s*units?\b/i.test(line)
    )
    .join('\n');
}

// One line per course ("CODE | Title | n units") under level/semester headers.
export const COURSE_INDEX = extractIndexLines(COURSE_KNOWLEDGE);

const normalizeCode = (s) => String(s).toUpperCase().replace(/[^A-Z0-9]/g, '');

// The ~22 courses shared across most University of Uyo science/engineering
// programmes (see crossDepartmental in src/data/courses.js) — what a
// foundation-mode student's tutor should know about.
const FOUNDATION_CODES = new Set(getCrossDepartmentalCourses().map(c => normalizeCode(c.code)));

// ─── Generated knowledge for catalogues without a hand-authored string ───────
//
// Cybersecurity's COURSE_KNOWLEDGE above is hand-written and richer than
// anything derivable from the course objects, so it stays as-is. Every other
// department renders the same format from its catalogue data instead, which
// keeps adding a department a one-file job (see departments.js).

const ROMAN_SEMESTER = { 1: 'FIRST', 2: 'SECOND' };

function knowledgeBlockForCourse(course) {
  const lines = [`${course.code} | ${course.title} | ${course.units} unit${course.units === 1 ? '' : 's'}`];
  if (course.topics?.length) lines.push(`Skills: ${course.topics.join('; ')}.`);
  if (course.textbooks?.length) {
    lines.push(`Textbooks: ${course.textbooks
      .map(t => `"${t.title}"${t.authors ? ` (${t.authors}${t.note ? ` — ${t.note}` : ''})` : ''}`)
      .join('; ')}.`);
  }
  if (course.studyTips?.length) lines.push(`Tips: ${course.studyTips.join('. ')}.`);
  return lines.join('\n');
}

// Mirrors the layout of COURSE_KNOWLEDGE exactly — a "=== title ===" line, then
// "── LEVEL · SEMESTER (n units)" section headers with course blocks under them
// — because extractIndexLines() and findCourseEntry() both parse that shape.
function buildKnowledgeFromCourses(courseList, title) {
  const sections = [];
  for (const level of [100, 200, 300, 400]) {
    for (const semester of [1, 2]) {
      const inSection = courseList.filter(c => c.level === level && c.semester === semester);
      if (!inSection.length) continue;
      const units = inSection.reduce((sum, c) => sum + c.units, 0);
      const header = `── ${level} LEVEL · ${ROMAN_SEMESTER[semester]} SEMESTER (${units} units) ─────────────────────`;
      sections.push(`${header}\n\n${inSection.map(knowledgeBlockForCourse).join('\n\n')}`);
    }
  }
  return [`=== ${title} ===`, ...sections].join('\n\n');
}

// ─── Department registry ─────────────────────────────────────────────────────
//
// One entry per department slug in src/data/departments.js. Each carries the
// knowledge text its students' tutor may draw on and the course list its
// lecture-note lookups may reach — so scoping falls out of which catalogue the
// student belongs to, with no per-department branching further down.
//
// This registry is deliberately separate from src/data/departments.js: that
// module's loadCatalogue() uses extensionless dynamic imports ('./courses'),
// which Vite resolves but plain Node ESM — how these functions run — does not.

const FOUNDATION_KNOWLEDGE = filterKnowledgeToCodes(COURSE_KNOWLEDGE, FOUNDATION_CODES)
  .replace(/^===.*===/, '=== SHARED FOUNDATION COURSES — UNIVERSITY OF UYO ===');

const DATA_SCIENCE_KNOWLEDGE = buildKnowledgeFromCourses(
  dataScienceCourses,
  'B.Sc. DATA SCIENCE — UNIVERSITY OF UYO — FULL COURSE CATALOGUE',
);

const DEPARTMENTS = {
  cybersecurity: { knowledge: COURSE_KNOWLEDGE, courses },
  dataScience: { knowledge: DATA_SCIENCE_KNOWLEDGE, courses: dataScienceCourses },
  general: { knowledge: FOUNDATION_KNOWLEDGE, courses: getCrossDepartmentalCourses() },
};

const DEFAULT_DEPARTMENT = 'cybersecurity';

// An unrecognised or missing slug falls back to Cybersecurity, matching the
// frontend's DEFAULT_DEPARTMENT convention in src/data/departments.js.
function departmentFor(departmentSlug) {
  return DEPARTMENTS[departmentSlug] || DEPARTMENTS[DEFAULT_DEPARTMENT];
}

function effectiveSlug(departmentSlug) {
  return DEPARTMENTS[departmentSlug] ? departmentSlug : DEFAULT_DEPARTMENT;
}

// Server-side mirror of materialsDepartmentFor() in src/data/departments.js —
// keep the two in step, including the two-flag rule (crossDepartmental = a
// foundation course; sharedMaterials = another department's course this one also
// takes). A course whose object we can't resolve (in the knowledge text but not
// the catalogue array) falls back to the department's own pool, which is the
// conservative choice: scoped, never over-shared.
function resolveMaterialsDepartment(course, departmentSlug) {
  const pooled = course?.crossDepartmental || course?.sharedMaterials;
  return pooled ? 'general' : effectiveSlug(departmentSlug);
}

export const DEPARTMENT_SLUGS = Object.keys(DEPARTMENTS);

// Filters COURSE_KNOWLEDGE down to just the course blocks whose code is in
// `allowed`, dropping any level/semester section header left with nothing
// under it (e.g. 300L Second Semester is entirely SIWES — all Cybersecurity —
// so a foundation student's catalogue has no section there at all).
function filterKnowledgeToCodes(knowledgeText, allowed) {
  const text = knowledgeText.trim();
  const titleMatch = text.match(/^===[^\n]*===/);
  const title = titleMatch ? titleMatch[0] : '';
  const rest = titleMatch ? text.slice(titleMatch[0].length) : text;

  const sections = rest
    .split(/\n(?=── )/)
    .map(s => s.trim())
    .filter(Boolean)
    .map(section => {
      const headerEnd = section.indexOf('\n');
      const rawHeader = headerEnd === -1 ? section : section.slice(0, headerEnd).trim();
      // The header's "(N units)" counts the FULL semester, so it would lie
      // above a filtered course list (e.g. "200 LEVEL · FIRST SEMESTER
      // (15 units)" over the 5 units a foundation student actually sees).
      // We can't substitute a true figure either — their real programme has
      // courses this catalogue doesn't carry — so drop the count entirely.
      const header = rawHeader.replace(/\s*\(\d+\s*units?\)/i, '');
      const body = headerEnd === -1 ? '' : section.slice(headerEnd).trim();
      const keptBlocks = body
        .split(/\n\n+/)
        .map(b => b.trim())
        .filter(b => b && allowed.has(normalizeCode(b.split('\n')[0].split('|')[0].trim())));
      return keptBlocks.length ? `${header}\n\n${keptBlocks.join('\n\n')}` : null;
    })
    .filter(Boolean);

  return [title, ...sections].filter(Boolean).join('\n\n');
}

// Department-scoped course index for the tutor's system prompt. Cybersecurity
// (and any unrecognised slug) gets the full hand-authored index by identity;
// every other department gets the index for its own catalogue, so the prompt
// never advertises courses the student cannot take.
const DEPARTMENT_INDEXES = Object.fromEntries(
  Object.entries(DEPARTMENTS).map(([slug, dept]) => [
    slug,
    slug === DEFAULT_DEPARTMENT ? COURSE_INDEX : extractIndexLines(dept.knowledge),
  ])
);

export function getCourseIndexForDepartment(departmentSlug) {
  return DEPARTMENT_INDEXES[departmentSlug] || DEPARTMENT_INDEXES[DEFAULT_DEPARTMENT];
}

// One line per module ("Module NN | Title") under track headers.
export const MODULE_INDEX = MODULE_KNOWLEDGE
  .split('\n')
  .filter(line =>
    line.startsWith('===') ||
    line.startsWith('──') ||
    /^Module \d/.test(line)
  )
  .join('\n');

// The department catalogues are the single source of truth for lecture-note
// content (they're what LectureNotes.jsx renders on the course page) — read
// them directly rather than hand-copying notes into a second knowledge base
// here, which drifts the moment someone edits a catalogue and forgets the copy.
//
// A few course codes are duplicated within a catalogue (e.g. "CYB 311" is both
// Cryptography and SIWES I). For note lookup, an entry that actually HAS
// lecture notes wins over one that doesn't — otherwise plain insertion order
// could resolve "CYB 311" to the notes-less sibling and silently drop real
// notes once they're added.
function buildNoteIndex(courseList) {
  const byCode = new Map();
  for (const c of courseList) {
    const key = normalizeCode(c.code);
    const existing = byCode.get(key);
    // `notesKey` names a lazily-loaded note file; a few courses still hold their
    // notes inline. Either counts as "has notes" when breaking a code collision.
    const has = (x) => noteTopicCount(x) > 0;
    if (!existing || (!has(existing) && has(c))) {
      byCode.set(key, c);
    }
  }
  return byCode;
}

// One note index per department, so a student only ever resolves notes for a
// course their own catalogue actually carries.
const DEPARTMENT_NOTE_INDEXES = Object.fromEntries(
  Object.entries(DEPARTMENTS).map(([slug, dept]) => [slug, buildNoteIndex(dept.courses)])
);

function lectureNoteItemLine(item) {
  if (item && typeof item === 'object') return item.def ? `${item.term} — ${item.def}` : String(item.term ?? '');
  return String(item ?? '');
}

// Flattens one lecture-note section (see LectureNotes.jsx for the shape) to
// plain text. Types with no textual content for the model (image, code, mosca,
// resource) are skipped.
function flattenLectureNoteSection(section) {
  if (!section) return '';
  const parts = [];
  switch (section.type) {
    case 'text':
    case 'definition':
    case 'note':
      if (section.text) parts.push(section.text);
      if (Array.isArray(section.items)) parts.push(section.items.map(lectureNoteItemLine).join('; '));
      break;
    case 'bullets':
    case 'termlist':
    case 'fivers':
      if (Array.isArray(section.items)) parts.push(section.items.map(lectureNoteItemLine).join('; '));
      break;
    case 'table':
      if (Array.isArray(section.rows)) parts.push(section.rows.map(r => r.join(' | ')).join('; '));
      break;
    case 'proscons':
      if (Array.isArray(section.advantages)) parts.push(`Advantages: ${section.advantages.join('; ')}`);
      if (Array.isArray(section.disadvantages)) parts.push(`Disadvantages: ${section.disadvantages.join('; ')}`);
      break;
    case 'casestudy':
      if (section.prompt) parts.push(section.prompt);
      if (Array.isArray(section.tasks)) parts.push(`Tasks: ${section.tasks.join('; ')}`);
      break;
    default:
      return '';
  }
  const body = parts.filter(Boolean).join(' ');
  if (!body) return '';
  return section.heading ? `${section.heading}: ${body}` : body;
}

// Per-topic content cap keeps one dense topic (e.g. a full student seminar
// writeup) from crowding out the rest; the total cap keeps the whole course's
// notes within the tutor's per-request token budget (see MAX_NOTE_CHARS in
// tutorTools.js for the sibling limit on uploaded notes).
const MAX_LECTURE_TOPIC_CHARS = 500;
const MAX_LECTURE_NOTES_CHARS = 3500;

// Every topic title, in order, so "list the topics" is always answerable
// exactly — even once the truncated content below cuts a later topic off.
async function lectureNotesText(course) {
  // Notes live in per-course chunks (src/data/lectureNotes/index.js). On the
  // server that is a plain dynamic import, resolved once per process and then
  // cached by the module registry — so a repeat lookup costs nothing.
  const topics = await loadNotesFor(course);
  if (!topics?.length) return '';

  const titleLine = topics.map(t => `Topic ${t.number}: ${t.title}`).join('\n');

  const blocks = topics.map(topic => {
    const body = (topic.sections || [])
      .map(flattenLectureNoteSection)
      .filter(Boolean)
      .join(' ')
      .slice(0, MAX_LECTURE_TOPIC_CHARS);
    return body
      ? `Topic ${topic.number}: ${topic.title} — ${body}`
      : `Topic ${topic.number}: ${topic.title} (no notes uploaded yet)`;
  });

  let details = blocks.join('\n\n');
  if (details.length > MAX_LECTURE_NOTES_CHARS) {
    details = `${details.slice(0, MAX_LECTURE_NOTES_CHARS)}\n[...truncated — ask about a specific topic by name for more detail]`;
  }

  return `ALL TOPICS:\n${titleLine}\n\nTOPIC DETAIL:\n${details}`;
}

// Resolves a (possibly loosely-formatted) course code to its catalogue entry.
// Returns { code, outline } where `code` is the CANONICAL course code exactly
// as stored in courses.js / course_materials.course_code (e.g. "CYB 222"),
// so callers can do an exact-match DB lookup that agrees with this resolver's
// fuzzy matching. `code` is null when only lecture notes matched (no catalogue
// Resolves a course from the SLUG a material upload claims to be for, scoped to
// the uploader's own department catalogue. Exists so api/extract.js can derive
// `course_code` and the materials pool itself rather than trusting either from
// the request body — before this, a client could file a note under any course,
// in any pool, by editing the JSON it posted.
//
// Returns null when that department's catalogue has no such slug, which the
// caller treats as "reject the upload" rather than "fall back to something".
export function findCourseBySlug(courseSlug, departmentSlug) {
  if (typeof courseSlug !== 'string' || !courseSlug.trim()) return null;

  const department = departmentFor(departmentSlug);
  const course = (department.courses || []).find(c => c.slug === courseSlug);
  if (!course) return null;

  return {
    slug: course.slug,
    code: course.code,
    level: course.level,
    materialsDepartment: resolveMaterialsDepartment(course, departmentSlug),
  };
}

// block to take a canonical code from). Returns null when nothing matches.
//
// departmentSlug scopes the result to that department's catalogue (see
// getCourseIndexForDepartment) — a foundation-mode or Data Science student
// asking about a Cybersecurity-only course (e.g. "CYB 311") gets null, same as
// an unknown code, rather than an answer for a course outside their programme.
// Scoping is structural: each department searches only its own knowledge text
// and its own note index, so there is nothing to filter out afterwards. Omit
// the slug (or pass an unrecognised one) for the full Cybersecurity catalogue.
export async function findCourseEntry(courseCode, departmentSlug) {
  const target = normalizeCode(courseCode);
  if (!target) return null;
  const department = departmentFor(departmentSlug);
  const noteIndex = DEPARTMENT_NOTE_INDEXES[departmentSlug] || DEPARTMENT_NOTE_INDEXES[DEFAULT_DEPARTMENT];

  const blocks = department.knowledge.split(/\n\n+/).filter(b => b.includes('|'));
  const firstLineCode = (block) => block.trim().split('\n')[0].split('|')[0].trim();
  const codeOf = (block) => normalizeCode(firstLineCode(block));

  // Exact code matches take precedence. Only fall back to suffix matches
  // (e.g. typing "CYB 424" to reach "UUY-CYB 424") when nothing matches the
  // code exactly — otherwise "CYB 222" wrongly also drags in the distinct
  // course "UUY-CYB 222".
  let matches = blocks.filter(b => codeOf(b) === target);
  if (!matches.length) matches = blocks.filter(b => codeOf(b).endsWith(target));

  // Same exact-then-suffix precedence as the catalogue block match above, so
  // "CYB 222" resolves lecture notes for CYB 222 and not UUY-CYB 222.
  let courseObj = noteIndex.get(target);
  if (!courseObj) {
    for (const [code, c] of noteIndex) {
      if (code.endsWith(target)) { courseObj = c; break; }
    }
  }
  const notes = courseObj ? await lectureNotesText(courseObj) : '';

  if (!matches.length && !notes) return null;

  const outline = [
    ...matches.map(b => b.trim()),
    notes && `LECTURE NOTES (authoritative, from the lecturer):\n${notes}`,
  ].filter(Boolean).join('\n\n');

  return {
    code: matches.length ? firstLineCode(matches[0]) : (courseObj?.code ?? null),
    outline,
    // Which course_materials pool this course's uploads live in — mirrors
    // materialsDepartmentFor() in src/data/departments.js. Resolved from the
    // catalogue entry rather than the student, so a shared course reads the
    // same pooled notes whichever programme is asking.
    materialsDepartment: resolveMaterialsDepartment(courseObj, departmentSlug),
  };
}

// Full catalogue entry text for one course code, plus uploaded lecture notes
// when they exist for it. Returns null when nothing matches.
export async function findCourse(courseCode) {
  return (await findCourseEntry(courseCode))?.outline ?? null;
}

const TRACK_SECTION_HEADERS = {
  java: '── JAVA TRACK',
  python: '── PYTHON TRACK',
  c: '── C TRACK',
};

// Full content block for one module in a track. Returns null when not found.
export function findModule(track, moduleNumber) {
  const header = TRACK_SECTION_HEADERS[String(track).toLowerCase()];
  if (!header) return null;

  const start = MODULE_KNOWLEDGE.indexOf(header);
  if (start === -1) return null;

  const rest = MODULE_KNOWLEDGE.slice(start + header.length);
  const nextHeader = rest.search(/\n── /);
  const section = nextHeader === -1 ? rest : rest.slice(0, nextHeader);

  const wanted = `Module ${String(moduleNumber).padStart(2, '0')} `;
  const block = section
    .split(/\n\n(?=Module \d)/)
    .find(b => b.trim().startsWith(wanted));

  return block ? block.trim() : null;
}
