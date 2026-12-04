// CYB 312 — Biometrics Security
// Converted from "CYB 312: Biometrics Security — Lecture Notes" by
// Dr Samuel Akpan Robinson (November 2026), the validated / enhanced learning
// edition (CYB_312_Validated_Complete_Manual.docx). Topic number = lecture
// number; topics 15–18 are the manual's exercise bank, answer key, glossary
// and references.
//
// The manual's own blue "Explanation" blocks and "Validation note" blocks are
// supplementary material — the manual says they are not statements attributed
// to the lecturer — so each one is a `note` section ("Added for clarity"),
// with the block's own title as its heading. Everything else (text, tables,
// worked examples, exercises, MATLAB listings) is the manual's wording.
//
// Equations were Word math objects and are transcribed to TeX; the Sobel
// kernels and worked patch in Lecture 2 were small Word tables beside the
// maths and are written as matrices. The front matter (contents, lists of
// tables and figures, course-information table and lecture plan) and the
// back-matter figure index are omitted: the course page already carries the
// outline, and the figures are captioned where they appear.
//
// Figures are the manual's own images, extracted unchanged to
// public/lecture-notes/cyb-312/ in document order (fig-01 … fig-73).
// Many are labelled in the manual as schematic or synthetic teaching
// illustrations; their captions say so and are kept verbatim.
//
// Which syllabus items each topic reaches is recorded on the course as
// `noteCoverage` (courses.js), not here.

const IMG = '/lecture-notes/cyb-312';

export const cyb312LectureNotes = [
  // ─────────────────────────────────────────────────────────────────
  //  TOPIC 1 — INTRODUCTION TO BIOMETRICS
  // ─────────────────────────────────────────────────────────────────
  {
    number: "1",
    title: "Introduction to biometrics",
    sections: [
      {
        type: "text",
        text: "Biometrics is the automatic recognition of a person from their body or behaviour, and its value is that it ties an identity to the person physically present rather than to a password or card they hold.",
      },
      {
        type: "text",
        text: "Objectives. By the end of this lecture students should be able to: define biometrics and key terms; place biometrics among the three authentication factors; outline the history of the field; state and apply Jain's seven properties of a good trait; describe the generic biometric system; and distinguish verification from identification.",
      },
      {
        type: "note",
        heading: "Explanation: Start with something familiar",
        text: "Imagine that your phone is locked. You place your finger on its sensor and it opens. Another person tries, but the phone usually refuses. The phone compares measurable patterns from your finger with a record it saved when you first set up fingerprint unlocking.",
        items: [
          "Identity means who a person is. Recognition means using evidence to decide whether a person is known to the system. Automatic means that a computer performs the comparison rather than a human examining each sample. A biometric decision is not absolute proof: even a well-designed system can make mistakes.",
        ],
      },
      {
        type: "text",
        heading: "1.1 What is biometrics?",
        text: "The word comes from Greek bios (life) and metron (measure). Jain, Ross and Prabhakar define biometrics as the automatic recognition of individuals based on their physiological and/or behavioural characteristics (Jain et al. 2004).",
      },
      {
        type: "bullets",
        items: [
          "Physiological (biological) traits are what you are: fingerprint, face, iris, retina, palm, hand geometry, vein pattern, ear, DNA.",
          "Behavioural traits are what you do: voice, signature, gait (walking style), keystroke rhythm.",
          "Voice is often called a mixed trait: the vocal tract is physical, but the way you speak is learned behaviour.",
        ],
      },
      {
        type: "note",
        heading: "Explanation: Body traits versus behaviour",
        text: "A trait is a characteristic that can be measured. Physiological means related to the structure of the body, while behavioural means related to how you perform an action. Fingerprint lines, facial shape, the coloured ring of the eye (iris), blood-vessel patterns in the back of the eye (retina), hand dimensions and DNA are examples of body traits. Gait is how you walk; keystroke rhythm is the timing of your typing. A signature can be analysed by its shape and, with a digital pen, its motion and timing.",
        items: [
          "Voice is a mixture. The shape of the throat and vocal folds influences sound, while accent, speaking rhythm and pronunciation are learned. Speaker recognition asks who is speaking; speech recognition asks what words were said. They are different tasks.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-01.png`,
        width: 1200,
        height: 325,
        alt: "Learning illustration 1A. Examples of body, behavioural and mixed traits (schematic).",
        caption: "Learning illustration 1A. Examples of body, behavioural and mixed traits (schematic).",
      },
      {
        type: "text",
        text: "The international vocabulary standard, International Organization for Standardization / International Electrotechnical Commission standard (ISO/IEC) 2382-37, uses neutral terms that students will meet in the literature:",
      },
      {
        type: "table",
        headers: ["Everyday term", "ISO/IEC 2382-37 term"],
        rows: [
          ["User", "Biometric capture subject"],
          ["Template", "Biometric reference"],
          ["Matching", "Comparison"],
          ["Sample", "Biometric sample (captured data)"],
          ["Score", "Comparison score"],
        ],
        heading: "Table 1.1: Everyday and ISO/IEC 2382-37 biometric terms",
      },
      {
        type: "text",
        text: "Two ISO terms frame the security lectures. An impostor tries to be matched to someone else's reference (for example, using a fake finger to unlock another person's account).",
      },
      {
        type: "text",
        text: "An identity concealer tries to avoid being matched to their own reference (for example, a person registering twice for voter cards or loans).",
      },
      {
        type: "note",
        heading: "Explanation: Understand the vocabulary and security roles",
        text: "Imagine registering a fingerprint at a school laboratory. You are the capture subject. The scanner takes a sample (the newly captured data). The computer extracts useful details and saves a reference or template, like a compact description of the fingerprint pattern. A later sample is compared with that reference; the matcher produces a comparison score, a number describing how similar or different the two are. This score is not automatically a probability.",
        items: [
          "An impostor claims an identity that is not theirs, for example by trying to use another student’s account. An identity concealer tries not to be linked to an existing identity, for example by registering again under a different name. One tries to look like someone else; the other tries to avoid being recognised as themselves. ISO/IEC standards give researchers common vocabulary.",
        ],
      },
      {
        type: "note",
        heading: "Validation note: Recognition is probabilistic, not proof of uniqueness",
        text: "A biometric system estimates whether two measurements are sufficiently similar. Distinctiveness does not prove that every person has an absolutely unique measurable pattern. A match can be wrong. Identity proofing at enrolment, a trusted authenticator, secure recovery and other evidence remain necessary. NIST SP 800-63B-4, section 3.2.3, requires a physical authenticator and a non-biometric alternative within its scope [V1].",
      },
      {
        type: "table",
        headers: ["Factor", "Examples", "Strength", "Weakness"],
        rows: [
          [
            "Something you know",
            "Password, PIN, security question",
            "Cheap; easy to change",
            "Forgotten, shared, guessed, phished",
          ],
          [
            "Something you have",
            "ATM card, smart card, token, SIM",
            "Hard to guess",
            "Lost, stolen, lent to others",
          ],
          [
            "Something you are",
            "Fingerprint, face, iris, voice",
            "Always with you; cannot be lent",
            "Not secret; cannot be changed if stolen; errors are probabilistic",
          ],
        ],
        heading: "1.2 Biometrics among the authentication factors — Table 1.2: The three authentication factors compared",
      },
      {
        type: "text",
        text: "Passwords are expensive to support: Jain et al. cite Gartner estimates that 20–50% of help-desk calls are password resets. Biometrics removes this burden, but it brings a new risk. A biometric is not a secret and cannot be reissued. You leave fingerprints on every glass and your face is in every photograph. For this reason, NIST guidance treats biometrics as one factor inside multi-factor authentication (MFA), bound to a physical device such as a phone, rather than as a stand-alone secret.",
      },
      {
        type: "note",
        heading: "Explanation: Three ways to prove your identity",
        text: "Authentication means checking whether someone really is the person or authorised user they claim to be. Imagine a bank asking for a PIN, a card and a fingerprint. The PIN is something you know (knowledge); the card is something you have (possession); the fingerprint is something you are (inherence). A PIN and a password are both knowledge factors, so using both does not by itself create multi-factor authentication.",
        items: [
          "Multi-factor authentication (MFA) combines different categories of evidence. For example, a phone can use a device-held credential unlocked by your fingerprint. A stolen password can usually be reset, but your actual finger or face cannot be replaced like a password. Protect the saved biometric reference, restrict access to it and provide another way for genuine users to sign in when recognition fails.",
          "The 20–50% figure in the manual is a cited historical estimate: it means roughly 20 to 50 out of every 100 help-desk calls in that estimate, not a universal current measurement. A help desk is the service that helps users solve technical problems.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-02.png`,
        width: 1200,
        height: 335,
        alt: "Learning illustration 1B. The three authentication factor categories.",
        caption: "Learning illustration 1B. The three authentication factor categories.",
      },
      {
        type: "table",
        headers: ["Year", "Milestone"],
        rows: [
          ["1858", "William Herschel uses handprints on contracts in Bengal, India"],
          [
            "1880s",
            "Alphonse Bertillon's body-measurement system (Bertillonage) used by French police",
          ],
          [
            "1892",
            "Francis Galton publishes Finger Prints; first crime solved by fingerprints in Argentina",
          ],
          [
            "c.1900",
            "Sir Edward Henry's fingerprint classification, used worldwide until computers took over",
          ],
          ["1964", "Woodrow Bledsoe's first computer face matching"],
          [
            "1977",
            "First Automated Fingerprint Identification System (AFIS), Royal Canadian Mounted Police",
          ],
          ["1991", "Turk and Pentland's \"eigenfaces\" method of face recognition"],
          ["1994", "John Daugman patents iris recognition"],
          ["2001", "Viola–Jones real-time face detector"],
          ["2002", "ISO/IEC JTC 1/SC 37 (Biometrics standards committee) founded"],
          [
            "2014–2015",
            "Deep learning (DeepFace, FaceNet) brings face recognition close to human accuracy",
          ],
          ["2017", "Apple Face ID: 3D face recognition on a mass-market phone"],
        ],
        heading: "1.3 A short history — Table 1.3: Milestones in the history of biometrics",
      },
      {
        type: "text",
        text: "The lesson of the history is that each new technology replaced one that failed a key property. Bertillon's measurements were not distinctive enough and were hard to repeat. Paper fingerprint files were too slow at national scale, which AFIS solved. Early face methods failed under poor lighting and pose, which deep learning largely fixed.",
      },
      {
        type: "note",
        heading: "Explanation: Why biometric technology evolved",
        text: "Imagine a clerk with hundreds of paper fingerprint cards. To find a person, the clerk may need to compare many cards by hand. This is slow and requires skill. Automated Fingerprint Identification Systems (AFIS) use computers to search digital fingerprint records and return possible matches much faster. They still need appropriate checks and can make mistakes.",
        items: [
          "Earlier systems used measurements such as head size and limb length. Different people can have similar measurements, which makes such a system less distinctive. Later systems used more detailed patterns. Face recognition also evolved from manual or mathematical descriptions of faces to models trained on many examples. Better algorithms improve recognition, but lighting, camera quality and pose can still matter.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-03.png`,
        width: 1200,
        height: 275,
        alt: "Learning illustration 1C. A simplified evolution of biometric technology; see the original history table for dates.",
        caption: "Learning illustration 1C. A simplified evolution of biometric technology; see the original history table for dates.",
      },
      {
        type: "text",
        heading: "1.4 Properties of a good biometric trait",
        text: "Jain et al. list seven properties. No trait is best on all seven, so the right choice depends on the application.",
      },
      {
        type: "table",
        headers: ["Property", "Question it asks", "Example"],
        rows: [
          [
            "Universality",
            "Does everyone have it?",
            "Some manual labourers and elderly people have worn fingerprints",
          ],
          [
            "Distinctiveness (uniqueness)",
            "Are any two people different enough?",
            "Identical twins have similar faces but different irises and fingerprints",
          ],
          [
            "Permanence",
            "Does it stay the same over time?",
            "Fingerprint ridges form before birth; faces change with age",
          ],
          [
            "Collectability",
            "Can it be measured easily?",
            "A phone camera captures a face; DNA needs a laboratory",
          ],
          [
            "Performance",
            "Is it accurate, fast and affordable?",
            "Iris is highly accurate; gait is not",
          ],
          [
            "Acceptability",
            "Will people agree to use it?",
            "Retina scans (light shone into the eye) are unpopular",
          ],
          [
            "Circumvention",
            "How easily can it be faked?",
            "A printed photo may fool a weak face system. Low is good here.",
          ],
        ],
        heading: "Table 1.4: Jain's seven properties of a good biometric trait",
      },
      {
        type: "note",
        heading: "Explanation: The seven properties, in everyday language",
        text: "Suppose a school wants to choose a biometric system for attendance. Universality: can most pupils provide the trait? Distinctiveness: can the system tell two pupils apart, even if they look alike? Permanence: will the trait remain recognisable over months or years? Collectability: can a sensor capture it clearly and conveniently?",
        items: [
          "Performance: how accurately and quickly does the system work, and what resources does it need? Acceptability: are pupils comfortable with the collection, and do they understand why it is needed? Circumvention: can someone trick or bypass the system? Here lower ease of circumvention is better.",
          "A trait may be present in nearly everyone but still be difficult to capture from some people. For example, a person may have fingerprints but worn ridges may be hard to scan. These properties are not absolute ratings: the best choice depends on the users, equipment, environment and purpose. A school attendance system should also offer an alternative for pupils who cannot use the scanner.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-04.png`,
        width: 1200,
        height: 335,
        alt: "Learning illustration 1D. Seven questions to ask before choosing a biometric trait.",
        caption: "Learning illustration 1D. Seven questions to ask before choosing a biometric trait.",
      },
      {
        type: "text",
        heading: "1.5 The generic biometric system",
        text: "Every biometric system, whatever the trait, has the same building blocks:",
      },
      {
        type: "bullets",
        items: [
          "Sensor (capture): a scanner, camera, or microphone records the raw sample.",
          "Quality check and pre-processing: rejects poor samples; cleans the image or signal.",
          "Feature extraction: turns the sample into a compact set of numbers (the template or feature vector).",
          "Database (template store): holds enrolled templates, centrally or on a smart card or phone.",
          "Matcher: compares a new template with stored ones and outputs a similarity score.",
          "Decision module: compares the score with a threshold and outputs accept/reject or an identity.",
        ],
      },
      {
        type: "text",
        text: "The system works in two phases. In enrolment, a person's trait is captured for the first time and stored with their identity. In recognition, a new sample is captured and compared with stored templates.",
      },
      {
        type: "image",
        src: `${IMG}/fig-05.png`,
        width: 1344,
        height: 678,
        alt: "Generic biometric system · enrolment and recognition phases",
        caption: "Figure 1.1: Generic biometric system: enrolment and recognition phases",
      },
      {
        type: "text",
        text: "The same capture and feature-extraction steps run in both phases; only recognition adds the matcher and the threshold decision.",
      },
      {
        type: "note",
        heading: "Explanation: Follow a fingerprint through the system",
        text: "Enrolment is like creating a new school record. Recognition is like checking that record later. First, the sensor captures the fingerprint (the raw sample). A quality check asks whether it is clear enough. Pre-processing improves useful detail or removes unwanted noise. Feature extraction selects measurable patterns, such as where fingerprint ridges end or split. The saved reference is kept in a database or on a device.",
        items: [
          "During recognition, the same early steps prepare a new sample. The matcher compares its features with the enrolled reference. The decision module uses a rule called a threshold (a cut-off value) to decide what to do. In a simple illustrative similarity system, scores range from 0 to 100 and higher means more similar. If the threshold is 75, a score of 84 is accepted, while a score of 62 is rejected. A score of exactly 75 is accepted if the rule is “at least 75”.",
          "These numbers are invented for teaching, not measurements or universal security settings. Some systems use distance scores, where smaller is better. A threshold that is too strict may reject a genuine user; one that is too relaxed may accept an impostor. A real system chooses its threshold using testing and the security needs of the application.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-06.png`,
        width: 1200,
        height: 410,
        alt: "Learning illustration 1E. First-time enrolment and later recognition; the reference feeds the later comparison.",
        caption: "Learning illustration 1E. First-time enrolment and later recognition; the reference feeds the later comparison.",
      },
      {
        type: "table",
        headers: ["", "Verification (authentication)", "Identification"],
        rows: [
          ["Question", "\"Am I who I claim to be?\"", "\"Who am I?\""],
          [
            "Comparison",
            "1:1, against the claimed identity",
            "1:N, against everyone enrolled",
          ],
          ["Identity claim", "Yes (PIN, username, card, account number)", "No"],
          [
            "Nigerian example",
            "BVN check at a bank counter; unlocking a phone",
            "NIMC checking a new enrolee against all existing NIN records",
          ],
          [
            "Speed and difficulty",
            "Fast, one comparison",
            "Slower; errors grow with database size",
          ],
        ],
        heading: "1.6 Verification versus identification — Table 1.5: Verification versus identification",
      },
      {
        type: "text",
        text: "Identification serves two goals. Positive recognition stops several people using one identity (access control). Negative recognition stops one person holding several identities (duplicate voter, NIN or BVN registration). Only biometrics can achieve negative recognition, because a person can always invent a new name or obtain a new card, but not a new set of fingerprints.",
      },
      {
        type: "note",
        heading: "Explanation: One-to-one and one-to-many",
        text: "Verification (1:1) means checking one claimed identity against its enrolled reference. Think of a student presenting an ID card and then a fingerprint at a school gate. The question is: does this sample match the record associated with this card? Identification (1:N) means looking for a possible identity among many stored references, without starting with a specific identity claim. N simply means the number of enrolled identities being searched.",
        items: [
          "For example, if there are 500 enrolled students, a simple exhaustive identification search can involve 500 identity comparisons, while verification normally starts with the reference of just one claimed student. Real systems can use shortcuts or several references per person. Searching more identities creates more opportunities for an incorrect match; a system may also return no match.",
          "Positive recognition establishes or confirms identity, for example at an access gate. Negative recognition checks for an existing identity, for example to detect duplicate enrolment. “Negative” describes the purpose of the check, not a system failure. No system guarantees detection of every duplicate.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-07.png`,
        width: 1200,
        height: 335,
        alt: "Learning illustration 1F. Verification checks a claimed identity; identification searches multiple references.",
        caption: "Learning illustration 1F. Verification checks a claimed identity; identification searches multiple references.",
      },
      {
        type: "note",
        heading: "Validation note: Positive and negative recognition",
        text: "Verification and identification describe how many references are searched; positive and negative recognition describe the purpose. A duplicate search supports negative recognition, but biometrics are not the only possible evidence of duplicate identity. Documentary, biographic and administrative checks can also help. A candidate from a 1:N search is not proof of identity.",
      },
      {
        type: "bullets",
        heading: "Summary",
        items: [
          "Biometrics recognises people from physiological or behavioural traits.",
          "It complements passwords and cards but is not secret and cannot be changed.",
          "A good trait is judged on seven properties; none is perfect.",
          "All systems share sensor, feature extraction, database, matcher and decision stages, working in enrolment and recognition phases.",
          "Verification is 1:1; identification is 1:N.",
        ],
      },
      {
        type: "bullets",
        heading: "Exercises for Lecture 1",
        items: [
          "Define biometrics. Classify each as physiological or behavioural: iris, gait, signature, palm vein, voice, ear shape, keystroke rhythm.",
          "List the three authentication factors and give one Nigerian example of each from banking or mobile money.",
          "Why can a stolen password be replaced but not a stolen fingerprint? State one consequence for system designers.",
          "Rate fingerprint, face and iris as High, Medium or Low for universality, acceptability and circumvention. Justify each rating in one sentence.",
          "Explain why \"circumvention\" is the only property where a low rating is good.",
          "Classify each as verification or identification, and as positive or negative recognition: (a) INEC BVAS accreditation of a voter at a polling unit, (b) NIMC de-duplication, (c) unlocking a phone, (d) police searching a crime-scene print against a national database.",
          "Distinguish an impostor from an identity concealer, with one Nigerian example of each.",
          "Draw and label the generic biometric system showing both the enrolment and the recognition phases.",
          "Using the history table, explain how the failure of Bertillonage illustrates the property of distinctiveness.",
        ],
      },
      {
        type: "note",
        heading: "Explanation: Try it yourself — no equipment required",
        text: "Use four fictional student cards labelled A, B, C and D, with a different simple pattern drawn on each. Give a partner a copy of pattern C. First tell them it belongs to student C and ask them to compare only that card (verification). Then give them the same pattern without a name and ask them to search all four cards (identification). Discuss what happens if two patterns look almost alike.",
        items: [
          "Use fictional patterns only, rather than collecting or sharing anyone’s real biometric data.",
        ],
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────
  //  TOPIC 2 — INTRODUCTION TO DIGITAL IMAGE AND SIGNAL PROCESSING
  // ─────────────────────────────────────────────────────────────────
  {
    number: "2",
    title: "Introduction to digital image and signal processing",
    sections: [
      {
        type: "text",
        text: "Every biometric system first turns a physical trait into numbers, and image or signal processing is what cleans those numbers so a matcher can compare them reliably.",
      },
      {
        type: "text",
        text: "Objectives. Students should be able to: explain how images and sounds are digitised; compute image storage size; apply point operations, histogram equalisation and spatial filters by hand; explain thresholding, edge detection and morphology; and describe the basic steps of speech signal processing.",
      },
      {
        type: "note",
        heading: "Explanation: Why images and sounds become numbers",
        text: "Imagine sending a photograph or a voice note through your phone. The device cannot send your actual face or the air vibrating near your mouth. It measures the light or sound and stores those measurements as numbers. Digital means represented by discrete values that a computer can store and process. A signal is information that changes with position or time.",
        items: [
          "Image processing is like cleaning a dirty window so that you can see through it more clearly. Signal processing similarly helps make a recording useful for analysis. Neither can magically recover details that were never captured. In biometrics, the goal is to preserve the features that help distinguish people.",
        ],
      },
      {
        type: "text",
        heading: "2.1 What is a digital image?",
        text: "A digital image is a two-dimensional function f(x, y), where x and y are pixel coordinates and f is the brightness (grey level) at that point. Turning a real scene into a digital image takes two steps:",
      },
      {
        type: "bullets",
        items: [
          "Sampling digitises the coordinates: the scene is divided into a grid of M rows × N columns of picture elements (pixels).",
          "Quantization digitises the brightness: each pixel is given one of L = 2^k levels, where k is the bit depth. An 8-bit image has 256 levels, from 0 (black) to 255 (white).",
        ],
      },
      {
        type: "text",
        text: "The storage needed for an uncompressed image is:",
      },
      {
        type: "math",
        tex: "b=M\\times N\\times k \\text{bits}",
        caption: "Equation (2.1)",
      },
      {
        type: "text",
        text: "Worked example 2.1 (storage). A fingerprint image of 388 × 374 pixels at 8 bits needs 388 × 374 × 8 = 1,160,896 bits = 145,112 bytes ≈ 142 KB.",
      },
      {
        type: "text",
        text: "Resolution. Fingerprints are captured at a standard 500 pixels per inch (ppi), with 1000 ppi used for finer detail such as sweat pores (NIST IR 7839). At 500 ppi each pixel is 25.4 mm ÷ 500 ≈ 0.05 mm wide. Ridges repeat roughly every 0.5 mm, so one ridge and valley span about 10 pixels.",
      },
      {
        type: "note",
        heading: "Explanation: Pixels, bits, coordinates and storage",
        text: "A pixel is one tiny picture element. A matrix is a rectangular arrangement of values, like seats in a classroom. A row runs across and a column runs down. In f(x,y), x and y locate a pixel; f is its brightness. If f(3,1) = 200, the brightness at that location is 200. Computer indexing conventions can differ: MATLAB uses row first, column second, starting at 1.",
        items: [
          "Sampling chooses where to measure; quantization chooses which available number best represents the measured brightness. A bit is a binary digit, 0 or 1. With one bit you have two possible values, with two bits you have four (00, 01, 10, 11), and with three bits you have eight. The notation 2^k means multiply 2 by itself k times. For k = 8, 2^8 = 256 possibilities, numbered 0 to 255.",
          "Equation (2.1): M is the number of rows, N the number of columns and k the number of bits per pixel. Multiply rows by columns to count pixels, then multiply by bits per pixel. In the manual’s example, 388 × 374 = 145,112 pixels. Each needs 8 bits, so 145,112 × 8 = 1,160,896 bits. Divide by 8 because 8 bits make one byte: 145,112 bytes. Divide by 1024 for about 141.7 KiB (often informally called KB). This excludes headers and compression.",
          "Resolution describes the amount of detail sampled. Ppi means pixels per inch. Since one inch is 25.4 mm, 500 pixels per inch means each pixel spans 25.4 ÷ 500 = 0.0508 mm. A 0.5 mm ridge-and-valley period spans 0.5 ÷ 0.0508 ≈ 9.84 pixels. More pixels can capture more detail, but require more storage.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-08.png`,
        width: 1357,
        height: 451,
        alt: "Learning illustration 2A. A photograph and a simplified grayscale pixel grid; 0 is black and 255 is white. Photograph: scikit-image camera sample.",
        caption: "Learning illustration 2A. A photograph and a simplified grayscale pixel grid; 0 is black and 255 is white. Photograph: scikit-image camera sample.",
      },
      {
        type: "note",
        heading: "Validation note: Image size and storage units",
        text: "For uncompressed data, bits = rows × columns × bits per pixel; bytes = bits ÷ 8. A byte contains eight bits. Example 2.1 is 145,112 bytes = 145.112 kB (1 kB = 1,000 bytes) or 141.71 KiB (1 KiB = 1,024 bytes). File headers, metadata and compression can change the actual file size.",
      },
      {
        type: "text",
        heading: "2.2 Colour images",
        text: "A colour image stores three values per pixel. The common colour models are:",
      },
      {
        type: "table",
        headers: ["Model", "Channels", "Use in biometrics"],
        rows: [
          ["RGB", "Red, green, blue", "How cameras capture face images"],
          [
            "Grayscale",
            "One brightness value",
            "Fingerprint, iris and most classical face algorithms",
          ],
          [
            "HSV",
            "Hue, saturation, value (brightness)",
            "Skin detection less sensitive to lighting",
          ],
          [
            "YCbCr",
            "Brightness (Y) and two colour-difference channels",
            "Skin colour clusters tightly in the Cb–Cr plane; used in face detection and JPEG",
          ],
        ],
        heading: "Table 2.1: Colour models and their use in biometrics",
      },
      {
        type: "text",
        text: "CbCr is a family of digital color spaces used in video and image processing that separates brightness from color information.",
      },
      {
        type: "text",
        text: "The Three Components",
      },
      {
        type: "text",
        text: "Y (Luma): Brightness or light intensity (similar to a grayscale image).",
      },
      {
        type: "text",
        text: "Cb (Chroma Blue): The difference between blue and luma.",
      },
      {
        type: "text",
        text: "Cr (Chroma Red): The difference between red and luma.",
      },
      {
        type: "text",
        text: "To convert colour to grey, weight the channels by how sensitive the eye is to each:",
      },
      {
        type: "math",
        tex: "Y=0.299R+0.587G+0.114B",
        caption: "Equation (2.2)",
      },
      {
        type: "text",
        text: "Worked example 2.2. A pixel (R, G, B) = (200, 100, 50) gives Y = 59.8 + 58.7 + 5.7 = 124.2 ≈ 124.",
      },
      {
        type: "note",
        heading: "Explanation: How colours become numbers",
        text: "RGB means red, green and blue. Think of three adjustable coloured lights shining together. Each channel can be represented by a number from 0 to 255. (0,0,0) is black, (255,255,255) is white and (255,0,0) is red. A typical 8-bit-per-channel RGB pixel uses 24 bits, or 3 bytes, instead of one byte in an 8-bit grayscale image.",
        items: [
          "HSV describes colour differently: hue is the colour family (red, green, etc.), saturation is how vivid or washed out it looks, and value describes brightness. YCbCr separates luma (Y, a brightness-related quantity) from two colour-difference components (Cb and Cr). Different representations help computers analyse features under varying light.",
          "Equation (2.2) calculates a weighted sum. A weight tells us how much influence each channel has. Multiply red by 0.299, green by 0.587 and blue by 0.114, then add. For (200,100,50): 0.299 × 200 = 59.8; 0.587 × 100 = 58.7; 0.114 × 50 = 5.7. Add: 124.2, rounded to 124. The weights add to 1. Green has the greatest influence in this conversion.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-09.png`,
        width: 1444,
        height: 419,
        alt: "Learning illustration 2B. One RGB pixel and its three component values; the components combine to form the displayed colour.",
        caption: "Learning illustration 2B. One RGB pixel and its three component values; the components combine to form the displayed colour.",
      },
      {
        type: "note",
        heading: "Validation note: Colour terminology",
        text: "RGB stores three channels in an ordinary RGB image; grayscale uses one. YCbCr is a colour model that represents luma (Y) and two chroma components (Cb and Cr). The coefficients Y ≈ 0.299R + 0.587G + 0.114B are a common convention, not a universal conversion for every colour encoding.",
      },
      {
        type: "text",
        heading: "2.3 Fundamental steps of image processing",
        text: "Gonzalez and Woods describe a standard chain of steps. Every biometric pipeline is an instance of it:",
      },
      {
        type: "table",
        headers: ["Step", "What it does", "Fingerprint", "Iris", "Face"],
        rows: [
          [
            "Acquisition",
            "Capture the image",
            "Optical or capacitive sensor",
            "Near-infrared (NIR) camera",
            "Visible-light camera",
          ],
          [
            "Enhancement",
            "Improve visibility",
            "Gabor filtering",
            "Contrast adjustment",
            "Histogram equalisation",
          ],
          [
            "Segmentation",
            "Separate the object from the background",
            "Find the print area",
            "Find pupil and iris circles",
            "Detect the face",
          ],
          [
            "Morphology",
            "Clean up shapes",
            "Thin ridges to one pixel",
            "Clean eyelash masks",
            "Clean skin masks",
          ],
          [
            "Normalisation",
            "Remove size/position differences",
            "Grey-level normalisation",
            "\"Rubber sheet\" unwrapping",
            "Align eyes",
          ],
          [
            "Feature extraction",
            "Describe with numbers",
            "Minutiae points",
            "IrisCode bits",
            "Eigenface weights or CNN embedding",
          ],
          [
            "Recognition",
            "Compare and decide",
            "Minutiae matching",
            "Hamming distance",
            "Distance between vectors",
          ],
        ],
        heading: "Table 2.2: Fundamental image processing steps in fingerprint, iris and face systems",
      },
      {
        type: "note",
        heading: "Explanation: Follow the journey of a fingerprint",
        text: "Acquisition is taking a measurement. Enhancement improves useful detail, like adjusting a photograph that is too dark. Segmentation separates the region we want from the background. Morphology changes small shapes to remove unwanted specks or join breaks. Normalisation puts data into a more comparable form, such as correcting the position or brightness of a sample.",
        items: [
          "Feature extraction describes useful patterns with numbers, for example the locations of ridge endings. A feature vector is an ordered list of measurements. Recognition compares those descriptions and makes a decision. Detection (finding where a face is in a photo) is different from recognition (deciding whose face it is). CNN means convolutional neural network; an embedding is a learned numerical description. Later lectures explain these methods.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-10.png`,
        width: 1444,
        height: 346,
        alt: "Learning illustration 2C. Simplified synthetic ridge image processed through capture, enhancement, segmentation and thinning; actual biometric systems include other steps too.",
        caption: "Learning illustration 2C. Simplified synthetic ridge image processed through capture, enhancement, segmentation and thinning; actual biometric systems include other steps too.",
      },
      {
        type: "text",
        heading: "2.4 Enhancement: point operations",
        text: "Point operations change each pixel on its own, using only its grey level r to produce a new level s (here L = 256).",
      },
      {
        type: "table",
        headers: ["Operation", "Formula", "Example", "Biometric use"],
        rows: [
          [
            "Negative",
            "s = 255 – r",
            "r = 50 → s = 205",
            "Swap dark ridges to white for thinning",
          ],
          [
            "Contrast stretching",
            "s = (r − r_min) / (r_max − r_min) × 255",
            "Range 60–180, r = 120 → 127.5 ≈ 128",
            "Faint fingerprints",
          ],
          [
            "Gamma correction",
            "s = 255 × (r/255)^γ",
            "r = 128, γ = 0.5 → s ≈ 181",
            "Brighten under-exposed faces (γ < 1)",
          ],
          [
            "Thresholding",
            "s = 255 if r ≥ T, else 0",
            "T = 100, r = 120 → 255",
            "Binarise a fingerprint",
          ],
        ],
        heading: "Table 2.3: Point operations for image enhancement",
      },
      {
        type: "note",
        heading: "Explanation: Point operations: one pixel at a time",
        text: "Imagine changing every student’s mark using the same rule. Each mark is processed independently. A point operation does the same to pixels. In the table, r is the input brightness, s is the output, L is the number of possible levels and T is the threshold or cut-off.",
        items: [
          "Negative: subtract from 255. If r = 50, s = 255 − 50 = 205. Dark becomes bright and bright becomes dark. Contrast stretching: if the darkest pixel is 60 and brightest is 180, the range is 120. A pixel at 120 is 60 above the minimum, or halfway across the range. (120 − 60) ÷ (180 − 60) × 255 = 127.5, rounded to 128. If the minimum equals the maximum, the formula would divide by zero and must be handled separately.",
          "Gamma correction: divide by 255 to get a fraction, raise that fraction to gamma (γ), then multiply by 255 again. A power of 0.5 means square root. For r = 128, 128/255 ≈ 0.502; its square root is about 0.7085; multiplying by 255 gives about 181. A gamma below 1 brightens intermediate levels; above 1 darkens them. Thresholding replaces each value with either 0 or 255. At T = 100, 120 becomes 255 but 80 becomes 0.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-11.png`,
        width: 1444,
        height: 310,
        alt: "Learning illustration 2D. The same brightness ramp after negative, stretching and gamma correction.",
        caption: "Learning illustration 2D. The same brightness ramp after negative, stretching and gamma correction.",
      },
      {
        type: "text",
        heading: "2.5 Histogram and histogram equalisation",
        text: "A histogram counts how many pixels have each grey level. A dark image has its histogram bunched to the left; a low-contrast image has it bunched in a narrow band. Histogram equalisation spreads the levels out using the cumulative distribution function (CDF):",
      },
      {
        type: "math",
        tex: "{s}_{k}=\\operatorname{round}\\left[\\left(L-1\\right)\\sum_{j=0}^{k} \\frac{{n}_{j}}{MN}\\right]",
        caption: "Equation (2.3)",
      },
      {
        type: "text",
        text: "Worked example 2.3. A 3-bit image (L = 8) of 16 pixels has level 2 (4 pixels), level 3 (6 pixels), level 4 (4 pixels) and level 5 (2 pixels).",
      },
      {
        type: "table",
        headers: ["Level r_k", "Count n_k", "Cumulative count", "7 × CDF", "New level s_k"],
        rows: [
          ["2", "4", "4", "7 × 4/16 = 1.75", "2"],
          ["3", "6", "10", "7 × 10/16 = 4.375", "4"],
          ["4", "4", "14", "7 × 14/16 = 6.125", "6"],
          ["5", "2", "16", "7 × 16/16 = 7.0", "7"],
        ],
        heading: "Table 2.4: Histogram equalisation of a 3-bit image (Worked example 2.3)",
      },
      {
        type: "text",
        text: "The narrow input range 2–5 is spread to 2–7, so contrast increases. In practice, contrast-limited adaptive histogram equalisation (CLAHE), which works on small tiles, is preferred for unevenly lit iris and fingerprint images.",
      },
      {
        type: "note",
        heading: "Explanation: Histogram and cumulative counting",
        text: "A histogram is a counting chart, like counting how many students scored each mark. The horizontal axis shows possible brightness values; the vertical axis shows the number of pixels with each value. A narrow cluster means the image contains a small range of brightness values, often making details difficult to distinguish.",
        items: [
          "CDF means cumulative distribution function: the fraction of pixels at or below a particular brightness. In equation (2.3), nⱼ is the number of pixels at level j; MN is the total number of pixels; Σ means add all counts from level 0 through level k. Divide the running total by MN, multiply by L − 1 and round. Here k is the brightness-level index, not bit depth as in equation (2.1).",
          "For 16 pixels at levels 2, 3, 4 and 5, the counts are 4, 6, 4 and 2. Running totals are 4, 10, 14 and 16. A 3-bit image has L = 8, so L − 1 = 7. At level 3, the CDF is (4 + 6)/16 = 0.625, and 7 × 0.625 = 4.375, rounded to 4. Apply the same rule to all four levels to obtain 2, 4, 6, 7. CLAHE does this locally with a contrast limit to avoid excessive noise amplification.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-12.png`,
        width: 1443,
        height: 470,
        alt: "Learning illustration 2E. Histograms calculated from the manual’s 16-pixel example.",
        caption: "Learning illustration 2E. Histograms calculated from the manual’s 16-pixel example.",
      },
      {
        type: "text",
        heading: "2.6 Spatial filtering",
        text: "A spatial filter replaces each pixel with a weighted combination of its neighbours. The weights form a small grid called a mask or kernel, and sliding it over the image is called convolution.",
      },
      {
        type: "table",
        headers: ["Filter", "3 × 3 kernel", "Effect", "Biometric use"],
        rows: [
          [
            "Mean (box)",
            "All weights 1/9",
            "Blurs; reduces random noise",
            "Smoothing before edge detection",
          ],
          [
            "Gaussian",
            "(1/16) × [1 2 1; 2 4 2; 1 2 1]",
            "Smooth blur, fewer artefacts",
            "Pre-processing faces and irises",
          ],
          [
            "Median",
            "Not a kernel: takes the middle value",
            "Removes salt-and-pepper noise, keeps edges",
            "Dust specks on fingerprint sensors",
          ],
          ["Laplacian", "[0 1 0; 1 −4 1; 0 1 0]", "Highlights fine detail", "Sharpening"],
        ],
        heading: "Table 2.5: Common spatial filters",
      },
      {
        type: "note",
        heading: "Explanation: What a kernel does",
        text: "A kernel is a small grid of numbers placed over a larger grid of pixels. It is like moving a transparent 3-by-3 window over a tiled floor. Multiply each pixel by the corresponding weight and add the results to get a new value for the centre. Move the window one pixel and repeat. Strict mathematical convolution flips the kernel; correlation does not. Symmetric kernels such as the mean filter give the same result either way.",
        items: [
          "The mean kernel gives all nine pixels equal weight, 1/9. The Gaussian kernel gives the centre weight 4/16, the four directly adjacent pixels 2/16 each and the four corners 1/16 each. All weights sum to 1. Gaussian smoothing therefore gives nearby pixels more influence. The Laplacian instead highlights rapid brightness changes. Its weights sum to zero, so a perfectly uniform region gives zero.",
        ],
      },
      {
        type: "text",
        text: "Worked example 2.4 (mean vs median). A dust speck gives the neighbourhood [10 10 10; 10 255 10; 10 10 10].",
      },
      {
        type: "bullets",
        items: [
          "Mean = (8 × 10 + 255) ÷ 9 = 335 ÷ 9 ≈ 37. The speck is smeared, not removed.",
          "Median of {10, 10, 10, 10, 10, 10, 10, 10, 255} = 10. The speck disappears completely.",
        ],
      },
      {
        type: "text",
        text: "This is why the median filter is the standard remedy for impulse (salt-and-pepper) noise.",
      },
      {
        type: "note",
        heading: "Explanation: Why the median can remove dust",
        text: "The mean is the sum divided by the count. In the manual’s example, eight values of 10 and one value of 255 sum to 335. Dividing by 9 gives approximately 37. The bright speck influences the new centre value. The median is the middle value after sorting. With nine values, the fifth is the median: 10. A median filter does not multiply by fixed weights; it sorts the neighbourhood and takes the middle value.",
        items: [
          "Noise means unwanted variation in a measurement. Salt-and-pepper noise looks like random black and white dots. A median filter can remove isolated specks, although it may also alter fine detail.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-13.png`,
        width: 1394,
        height: 438,
        alt: "Learning illustration 2F. The manual’s noisy 3-by-3 patch and the two calculated centre outputs (rounded mean and median).",
        caption: "Learning illustration 2F. The manual’s noisy 3-by-3 patch and the two calculated centre outputs (rounded mean and median).",
      },
      {
        type: "text",
        text: "Frequency domain. The Fourier transform describes an image as a sum of waves. Slow changes in brightness are low frequencies; edges, ridges and noise are high frequencies. Low-pass filters blur; high-pass filters sharpen. A Gabor filter is a wave inside a bell-shaped (Gaussian) envelope, tuned to one direction and frequency. It is the standard tool for enhancing fingerprint ridges (Lecture 4) and encoding iris texture (Lecture 6).",
      },
      {
        type: "note",
        heading: "Explanation: Frequency, Fourier transforms and Gabor filters",
        text: "Frequency means how often something repeats. One cycle is one complete up-and-down wave. Hertz (Hz) means cycles per second for sound; spatial frequency means cycles per unit distance for an image. Slowly changing brightness has low spatial frequencies. Closely spaced fingerprint ridges have higher spatial frequencies.",
        items: [
          "A Fourier transform separates a complicated pattern into simpler waves, like identifying individual notes within a musical chord. A low-pass filter preserves slow variation and reduces rapid changes; a high-pass filter emphasises rapid changes and can emphasise noise as well. A Gabor filter is a wave multiplied by a bell-shaped envelope so it responds strongly to a particular spacing and direction in a small area. This helps follow local fingerprint ridges.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-14.png`,
        width: 1443,
        height: 525,
        alt: "Learning illustration 2G. Slow and fast waves and a localised Gabor-like waveform (schematic).",
        caption: "Learning illustration 2G. Slow and fast waves and a localised Gabor-like waveform (schematic).",
      },
      {
        type: "text",
        heading: "2.7 Segmentation: Thresholding and Edges",
        text: "Segmentation means splitting an image into the parts (the object) and everything else (the background). This section covers two ways to do it. Thresholding groups pixels by how bright they are. Edge detection finds the boundaries where brightness changes suddenly.",
      },
      {
        type: "text",
        heading: "1. Global thresholding",
        text: "Each pixel in a greyscale image has a brightness value, usually from 0 (black) to 255 (white). Global thresholding picks one cut-off value $T$:",
      },
      {
        type: "bullets",
        items: [
          "pixels brighter than $T$ are labelled object;",
          "pixels darker than $T$ are labelled background.",
        ],
      },
      {
        type: "text",
        text: "Think of it as drawing one line across the brightness scale. For example, on a scanned fingerprint or a document, the dark ridges or ink fall on one side of the line and the light paper falls on the other. The hard part is choosing where to draw the line, and Otsu’s method does that automatically.",
      },
      {
        type: "note",
        heading: "Explanation: Thresholding: deciding which side of a cut-off",
        text: "Imagine sorting stones into light and dark groups using a brightness number. Set a cut-off of 100. Under the convention used in equation table 2.3, pixels with values at least 100 become white (255); lower values become black (0). The two groups are called classes. In a binary image the computer often stores them as 1 and 0.",
        items: [
          "Foreground is the object of interest, while background is everything else. A dark fingerprint ridge may be the desired foreground, so the binary image may need to be inverted to make the ridge 1. Thresholding identifies regions; edge detection identifies boundaries.",
        ],
      },
      {
        type: "text",
        heading: "2. Otsu’s method: choosing T automatically",
        text: "Otsu’s idea is that the best threshold splits the pixels into two groups that are as different from each other as possible. The method tries every possible $T$ and gives each one a score, called the between-class variance:",
      },
      {
        type: "math",
        tex: "{{\\sigma }_{B}}^{2}\\left(T\\right)={\\omega }_{0}{\\omega }_{1}{\\left({\\mu }_{0}-{\\mu }_{1}\\right)}^{2}",
        caption: "Equation (2.4)",
      },
      {
        type: "table",
        headers: ["Symbol", "Meaning"],
        rows: [
          [
            "${\\omega }_{0}$, ${\\omega }_{1}$",
            "The fraction of pixels in each group (the two fractions add up to 1)",
          ],
          ["${\\mu }_{0}$, ${\\mu }_{1}$", "The average brightness of each group"],
          [
            "${\\left({\\mu }_{0}-{\\mu }_{1}\\right)}^{2}$",
            "How far apart the two group averages are",
          ],
        ],
      },
      {
        type: "text",
        text: "The score is high when two things are both true:",
      },
      {
        type: "bullets",
        items: [
          "The group averages are far apart. This is the ${\\left({\\mu }_{0}-{\\mu }_{1}\\right)}^{2}$ part, and it means the split separates dark from bright.",
          "Both groups are reasonably large. This is the ${\\omega }_{0}{\\omega }_{1}$ part. The product is largest when the split is 50/50, so a split that cuts off only one or two pixels scores low.",
        ],
      },
      {
        type: "text",
        text: "Otsu keeps the $T$ with the highest score.",
      },
      {
        type: "text",
        heading: "Worked example 2.5: Otsu’s method step by step",
        text: "The pixels are {20, 20, 30, 200, 210, 220}. You can see two natural groups: three dark pixels and three bright ones.",
      },
      {
        type: "text",
        text: "Split A, between 30 and 200:",
      },
      {
        type: "bullets",
        items: [
          "Dark group {20, 20, 30}: ${\\omega }_{0}=3/6=0.5$, and ${\\mu }_{0}=70/3\\approx 23.3$",
          "Bright group {200, 210, 220}: ${\\omega }_{1}=0.5$, and ${\\mu }_{1}=210$",
          "${{\\sigma }_{B}}^{2}=0.5\\times 0.5\\times {\\left(210-23.3\\right)}^{2}=0.25\\times {186.7}^{2}\\approx$ 8,711",
        ],
      },
      {
        type: "text",
        text: "Split B, between 20 and 30:",
      },
      {
        type: "bullets",
        items: [
          "Dark group {20, 20}: ${\\omega }_{0}=2/6$, and ${\\mu }_{0}=20$",
          "Bright group {30, 200, 210, 220}: ${\\omega }_{1}=4/6$, and ${\\mu }_{1}=660/4=165$",
          "${{\\sigma }_{B}}^{2}=\\left(2/6\\times 4/6\\right)\\times {145}^{2}=\\left(2/9\\right)\\times$ 21,025 ≈ 4,672",
        ],
      },
      {
        type: "text",
        text: "Result: Split A scores almost twice as high, so Otsu chooses it. That matches what we see: split B wrongly puts the dark pixel 30 in with the bright pixels, which drags their average down to 165.",
      },
      {
        type: "text",
        text: "For completeness, the other possible splits also score lower. Splitting between 200 and 210 gives about 4,835, and splitting between 210 and 220 gives about 2,136. So Split A really is the best.",
      },
      {
        type: "note",
        heading: "Explanation: Otsu’s method: the mathematics without shortcuts",
        text: "Otsu tests candidate cut-offs and chooses a split with the greatest between-class variance. In equation (2.4), σ²B(T) is the score at threshold T; ω₀ and ω₁ (omega) are the fractions in the two groups; μ₀ and μ₁ (mu) are their average brightness values. Squaring a difference means multiplying it by itself. The score is not a percentage: it measures group separation using both their sizes and their means.",
        items: [
          "Split A: dark group 20, 20, 30 has 3 of 6 pixels, so ω₀ = 3/6 = 0.5 and μ₀ = (20+20+30)/3 = 23.333… . Bright group 200, 210, 220 has ω₁ = 0.5 and μ₁ = 630/3 = 210. Difference = 186.666… . Square the difference, then multiply by 0.5 × 0.5: score ≈ 8,711.11.",
          "Split B: dark group 20, 20 has fraction 2/6 and mean 20. Bright group 30, 200, 210, 220 has fraction 4/6 and mean 660/4 = 165. Score = (2/6) × (4/6) × (165−20)² ≈ 4,672.22. The first split is much better because it separates the obvious dark and bright clusters. All thresholds strictly between 30 and 200 give the same grouping in this small example. In actual images, shadows can make one global threshold unsuitable.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-15.png`,
        width: 1442,
        height: 507,
        alt: "Learning illustration 2H. Two candidate thresholds for the exact brightness values in worked example 2.5.",
        caption: "Learning illustration 2H. Two candidate thresholds for the exact brightness values in worked example 2.5.",
      },
      {
        type: "note",
        heading: "Validation note: Otsu equation and complete check",
        text: "The formula is σ²_B(T) = ω₀ω₁(μ₀ − μ₁)². In this six-pixel example, the four possible nonempty splits have scores 4,672.22, 8,711.11, 4,834.72 and 2,135.56, respectively. The largest is the split between 30 and 200. For a rule that assigns values ≥ T to the bright class, any T with 30 < T ≤ 200 gives that split. The numerical threshold convention used by software may differ.",
      },
      {
        type: "text",
        heading: "3. Edge detection",
        text: "An edge is a place where brightness changes sharply, such as the outline of a face or the border of a fingerprint ridge. Edge detectors measure how fast brightness changes at each pixel. This rate of change is called the gradient.",
      },
      {
        type: "text",
        heading: "4. The Sobel operator",
        text: "Sobel slides two small 3 × 3 grids of weights, called kernels, over the image:",
      },
      {
        type: "math",
        tex: "G_x=\\begin{bmatrix}-1&0&1\\\\-2&0&2\\\\-1&0&1\\end{bmatrix}\\qquad G_y=\\begin{bmatrix}-1&-2&-1\\\\0&0&0\\\\1&2&1\\end{bmatrix}",
      },
      {
        type: "bullets",
        items: [
          "${G}_{x}$ subtracts the left column from the right column, so it responds to changes from left to right. These changes form vertical edges.",
          "${G}_{y}$ subtracts the top row from the bottom row, so it responds to changes from top to bottom. These changes form horizontal edges.",
          "The middle row or column is weighted 2 so that the centre pixel counts most. This also smooths out a little noise.",
        ],
      },
      {
        type: "text",
        text: "The two results are combined into one edge strength:",
      },
      {
        type: "math",
        tex: "|G|=\\sqrt{{{G}_{x}}^{2}+{{G}_{y}}^{2}}",
        caption: "Equation (2.5)",
      },
      {
        type: "math",
        tex: "\\text{Patch}=\\begin{bmatrix}10&10&100\\\\10&10&100\\\\10&10&100\\end{bmatrix}",
      },
      {
        type: "text",
        text: "${G}_{x}$: multiply each pixel by the matching weight in ${G}_{x}$ and add everything up.",
      },
      {
        type: "bullets",
        items: [
          "Left column: −1×10 − 2×10 − 1×10 = −40",
          "Middle column: weights are 0, so it adds 0",
          "Right column: +1×100 + 2×100 + 1×100 = +400",
          "Total: ${G}_{x}=400-40=360$. This is the same as the book’s shortcut: $(100-10)\\times (1+2+1)=90\\times 4=360$.",
        ],
      },
      {
        type: "text",
        text: "${G}_{y}$: every row is identical (10, 10, 100), so the top row cancels the bottom row and ${G}_{y}=0$.",
      },
      {
        type: "text",
        text: "Edge strength: $|G|=\\sqrt{{360}^{2}+{0}^{2}}=360$. That is a large value, so there is a strong edge. Because only ${G}_{x}$ responded, the brightness changes from left to right, and the edge itself runs vertically, between the second and third columns.",
      },
      {
        type: "note",
        heading: "Explanation: Sobel: finding the direction and strength of an edge",
        text: "A gradient measures how quickly brightness changes. If adjacent pixels are 10 and 11, the change is small; if they are 10 and 100, the change is large. The Sobel horizontal derivative Gx measures left-to-right change; Gy measures top-to-bottom change. A vertical edge separates left from right, so it produces a strong Gx response.",
        items: [
          "In worked example 2.6, multiply each of the nine brightness numbers by its matching kernel weight. Gx = (−10−20−10) + 0 + (100+200+100) = −40+400 = 360. Gy = 0 because identical top and bottom rows cancel. Equation (2.5) combines these perpendicular changes: square both, add and take the square root. √(360²+0²) = √129,600 = 360. The sign of a derivative describes the direction of the brightness change; the combined magnitude is non-negative.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-16.png`,
        width: 1382,
        height: 418,
        alt: "Learning illustration 2I. The manual’s Sobel example: a strong left-to-right brightness change creates a vertical edge.",
        caption: "Learning illustration 2I. The manual’s Sobel example: a strong left-to-right brightness change creates a vertical edge.",
      },
      {
        type: "note",
        heading: "Validation note: Sobel equation and kernel weights",
        text: "The combined gradient magnitude is G = √(Gx² + Gy²). In the displayed kernels, the middle row or column has weights of magnitude 2, but the centre coefficient itself is zero. Thus the pixels on either side of the centre receive additional weight, not the central pixel itself. The example gives Gx = 360, Gy = 0 and G = 360.",
      },
      {
        type: "text",
        heading: "5. The Canny detector",
        text: "Sobel’s output is often noisy, with thick and broken edges. Canny improves on it in four steps:",
      },
      {
        type: "bullets",
        items: [
          "Gaussian smoothing: blur the image slightly so that random noise isn’t mistaken for edges.",
          "Gradient calculation: measure edge strength and direction, often using Sobel.",
          "Non-maximum suppression: thin each thick edge to a line one pixel wide by keeping only the strongest pixel across the edge.",
          "Double thresholding (hysteresis): use two thresholds instead of one.",
          "Pixels above the high threshold are definite edges.",
          "Pixels below the low threshold are discarded.",
          "Pixels in between are kept only if they connect to a strong edge.",
        ],
      },
      {
        type: "text",
        text: "This keeps faint but real parts of an edge and throws away isolated specks of noise.",
      },
      {
        type: "table",
        heading: "Summary",
        headers: ["", "Thresholding (Otsu)", "Edge detection (Sobel / Canny)"],
        rows: [
          [
            "Question it answers",
            "Which pixels belong to the object?",
            "Where are the boundaries?",
          ],
          [
            "Works on",
            "Brightness of each pixel",
            "Change in brightness between neighbouring pixels",
          ],
          [
            "Best when",
            "Object and background have clearly different brightness",
            "Objects are defined by their outlines",
          ],
          [
            "Weakness",
            "Fails with uneven lighting, because one T can’t fit the whole image",
            "Sensitive to noise (Canny reduces this)",
          ],
        ],
      },
      {
        type: "note",
        heading: "Explanation: Canny: keeping the useful outlines",
        text: "Imagine tracing an outline in a noisy photograph. First smooth out tiny specks. Next measure changes using gradients. Non-maximum suppression means keeping only the strongest response across an edge, like choosing the centre of a thick pencil line. Finally use two cut-offs: strong edges stay; very weak responses go; intermediate responses stay only when connected to strong edges. This last linking process is called hysteresis.",
        items: [
          "Sobel can give a grayscale map of edge strength; Canny normally produces a thin binary edge map. Neither method knows which person is shown. Both help find shapes before feature extraction.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-17.png`,
        width: 1444,
        height: 481,
        alt: "Learning illustration 2J. Sobel gradient and Canny edge outputs from a sample photograph of coins (scikit-image coins sample).",
        caption: "Learning illustration 2J. Sobel gradient and Canny edge outputs from a sample photograph of coins (scikit-image coins sample).",
      },
      {
        type: "text",
        heading: "2.8 Morphological operations",
        text: "Morphology works on binary (black-and-white) images using a small shape called a structuring element B.",
      },
      {
        type: "table",
        headers: ["Operation", "Effect", "Biometric use"],
        rows: [
          [
            "Erosion",
            "Shrinks objects; removes small specks",
            "Remove isolated noise pixels",
          ],
          ["Dilation", "Grows objects; fills small gaps", "Join broken ridges"],
          [
            "Opening (erosion then dilation)",
            "Removes small spurs and thin bridges",
            "Clean a binarised fingerprint",
          ],
          [
            "Closing (dilation then erosion)",
            "Fills small holes and breaks",
            "Fill holes in ridges",
          ],
          [
            "Thinning (skeletonisation)",
            "Reduces shapes to one-pixel-wide lines",
            "Prepare ridges for minutiae extraction",
          ],
        ],
        heading: "Table 2.6: Morphological operations",
      },
      {
        type: "text",
        text: "Worked example 2.7 (1-D). Row 0 1 1 1 0 1 0 with B = [1 1 1] (treating pixels outside the row as 0). Erosion keeps a 1 only where all three neighbours are 1: result 0 0 1 0 0 0 0. Dilation sets a 1 wherever any neighbour is 1: result 1 1 1 1 1 1 1.",
      },
      {
        type: "note",
        heading: "Explanation: Morphology: changing shapes on a grid",
        text: "Imagine a small stencil moving over black and white tiles. The stencil is the structuring element B. We normally treat the object as 1 (white) and background as 0 (black). Erosion keeps a foreground pixel only when the required neighbouring positions fit inside the object, so the object shrinks. Dilation grows the foreground when the stencil overlaps an existing foreground pixel.",
        items: [
          "Opening means erosion followed by dilation: it removes small foreground specks while restoring larger shapes. Closing reverses the order: dilation followed by erosion, which can fill small holes and join short gaps. Thinning removes pixels while trying to preserve connections, leaving a skeleton.",
          "In the manual’s row 0 1 1 1 0 1 0, place the three-position stencil over each index. Erosion gives 1 only at the centre of the run of three 1s (position 3). Dilation gives 1 at each position because every three-position neighbourhood includes at least one 1. At the ends, treat missing values as 0 as instructed.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-18.png`,
        width: 1444,
        height: 349,
        alt: "Learning illustration 2K. Binary morphology on an artificial shape using a 3-by-3 square stencil. White denotes foreground.",
        caption: "Learning illustration 2K. Binary morphology on an artificial shape using a 3-by-3 square stencil. White denotes foreground.",
      },
      {
        type: "text",
        heading: "2.9 Introduction to signal processing for voice",
        text: "Speech is a one-dimensional signal x(t): air pressure changing over time. A microphone and sound card digitise it in the same two steps as an image.",
      },
      {
        type: "bullets",
        items: [
          "Sampling takes the value at regular intervals. The Nyquist theorem says the sampling rate must be at least twice the highest frequency present, or the signal is distorted (aliasing). Telephone speech is sampled at 8 kHz (frequencies up to 4 kHz); speaker-recognition research commonly uses 16 kHz.",
          "Quantization stores each sample with a fixed number of bits, usually 16.",
        ],
      },
      {
        type: "text",
        text: "Worked example 2.8. One minute of 16-bit mono speech at 16 kHz needs 16,000 × 16 × 60 = 15,360,000 bits = 1,920,000 bytes ≈ 1.92 MB.",
      },
      {
        type: "note",
        heading: "Explanation: From air vibrations to digital audio",
        text: "Sound is produced when something vibrates. A microphone converts changes in air pressure into an electrical signal. In x(t), t means time and x(t) is the measured signal value at that time. Amplitude tells how large the variation is; frequency tells how often it repeats. One kilohertz (kHz) means 1,000 Hz. Sampling at 16 kHz means taking 16,000 measurements each second.",
        items: [
          "Nyquist’s principle says sampling must be fast enough for the highest frequency of interest. A 4 kHz component needs a sampling rate at least twice that frequency in the idealised rule. Practical recording systems use a margin and anti-aliasing filters. Aliasing is when a rapidly changing signal appears falsely slow because too few measurements were taken.",
          "Mono means one audio channel. In worked example 2.8, 16,000 samples per second × 16 bits per sample × 60 seconds = 15,360,000 bits. Divide by 8 = 1,920,000 bytes, or 1.92 MB in decimal units. Real file headers or compression can change the actual file size.",
        ],
      },
      {
        type: "text",
        text: "The standard steps for preparing speech for recognition are:",
      },
      {
        type: "bullets",
        items: [
          "Pre-emphasis: boost high frequencies, which are weaker in speech.",
          "Framing: cut the signal into short overlapping frames, typically 20–30 ms long every 10 ms, because speech is roughly stable over such short spans.",
          "Windowing: multiply each frame by a smooth window (for example, Hamming) to reduce edge effects.",
          "Fourier transform (FFT): find which frequencies are present in each frame. Plotting this over time gives a spectrogram.",
          "Feature extraction: compute compact features such as Mel-frequency cepstral coefficients (MFCCs), covered in Lecture 7.",
          "Voice activity detection: discard silent frames, often using frame energy.",
        ],
      },
      {
        type: "text",
        text: "Worked example 2.9. At 16 kHz, a 25 ms frame holds 16,000 × 0.025 = 400 samples, and a 10 ms step is 160 samples.",
      },
      {
        type: "note",
        heading: "Explanation: Frames, windows, spectra and voice features",
        text: "One second has 1,000 milliseconds (ms). To convert 25 ms to seconds, divide by 1,000: 0.025 s. At 16,000 samples per second, a frame contains 16,000 × 0.025 = 400 samples. The 10 ms step is 160 samples. Consecutive frames overlap by 400 − 160 = 240 samples. This helps the system avoid losing information at frame boundaries.",
        items: [
          "Pre-emphasis boosts some higher frequencies. Windowing multiplies the frame by values that taper its ends, reducing artificial abrupt changes. FFT (Fast Fourier Transform) is an efficient way to calculate frequency information. A spectrogram is a picture of frequencies over time: horizontal position is time, vertical position is frequency, and colour represents signal energy or power.",
          "MFCC means Mel-frequency cepstral coefficients. It is a compact numerical summary of the short-term spectral shape of speech. It uses a frequency scale inspired by human hearing, logarithms and a mathematical transform. A logarithm describes a power: log₁₀(100) = 2 because 10² = 100. Voice activity detection identifies portions containing speech, often starting with an energy measure such as the sum of squared sample values.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-19.png`,
        width: 1444,
        height: 542,
        alt: "Learning illustration 2L. Sampled waveform and overlapping speech frames; synthetic teaching example, not recorded speech.",
        caption: "Learning illustration 2L. Sampled waveform and overlapping speech frames; synthetic teaching example, not recorded speech.",
      },
      {
        type: "note",
        heading: "Validation note: Sampling and the Nyquist boundary",
        text: "For reconstruction of an ideal band-limited signal, choose a sampling rate above twice the highest frequency of interest. Equality is a limiting case and is not a reliable practical design rule. An anti-alias filter suppresses frequencies that cannot be represented. Telephone speech sampled at 8 kHz therefore has a usable band below 4 kHz.",
      },
      {
        type: "bullets",
        heading: "Summary",
        items: [
          "Digitisation means sampling (positions or times) and quantization (values).",
          "Enhancement (point operations, histogram equalisation, filters) improves image quality.",
          "Segmentation (thresholding, edges) separates the trait from the background; morphology cleans and thins shapes.",
          "Speech is processed in short frames, transformed to the frequency domain, and summarised as features.",
        ],
      },
      {
        type: "bullets",
        heading: "Exercises for Lecture 2",
        items: [
          "(Calc) How many bytes does an uncompressed 640 × 480, 8-bit grayscale face image need? How many for the same image in 24-bit colour?",
          "(Calc) Convert the pixel (R, G, B) = (50, 150, 250) to grey using Y = 0.299R + 0.587G + 0.114B.",
          "(Calc) Apply the negative, and gamma correction with γ = 2, to r = 64 (L = 256).",
          "(Calc) Equalise the histogram of a 3-bit, 16-pixel image containing level 1 (8 pixels), level 2 (4 pixels) and level 6 (4 pixels).",
          "(Calc) Apply a 3 × 3 mean filter and a 3 × 3 median filter to the centre of [20 20 20; 20 0 20; 20 20 20]. Which removes the dark pixel better, and why?",
          "(Calc) Compute the Sobel Gx and Gy at the centre of [10 10 10; 10 10 10; 100 100 100]. What direction is the edge?",
          "(Calc) Find the Otsu threshold for {10, 15, 15, 120, 130}, showing σ_B² for at least two candidate splits.",
          "(Calc) Erode and dilate the row 1 1 0 1 1 1 0 with B = [1 1 1].",
          "(Calc) A voice system samples at 8 kHz with 16 bits per sample. How many bytes does a 5-second passphrase need? How many samples are in a 20 ms frame?",
          "Explain why speech is analysed in short frames rather than all at once.",
          "Match each technique to a biometric task: median filter, Otsu, thinning, Gabor filter, histogram equalisation.",
        ],
      },
      {
        type: "note",
        heading: "Explanation: Try it yourself before Lecture 3",
        text: "Draw a 5-by-5 grid on paper. Shade a few squares dark and assign numbers from 0 to 255. Set a threshold of 100 and turn each square into 0 or 1. Now change the threshold to 180. Which squares changed? Try a 3-by-3 median operation on a square surrounded by eight equal values. This simple activity reproduces the logic behind digital processing without software.",
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────
  //  TOPIC 3 — MATLAB IN BIOMETRIC IMAGE AND SIGNAL PROCESSING
  // ─────────────────────────────────────────────────────────────────
  {
    number: "3",
    title: "MATLAB in biometric image and signal processing",
    sections: [
      {
        type: "text",
        text: "MATLAB treats an image as a matrix and a sound as a vector, so every operation from Lecture 2 becomes one or two lines of code.",
      },
      {
        type: "text",
        text: "Objectives. Students should be able to: read, display and convert images and audio in MATLAB; apply enhancement, filtering, thresholding, edge detection and morphology; plot a spectrogram; and write a short script that processes a biometric sample end to end.",
      },
      {
        type: "bullets",
        heading: "3.1 Getting started",
        items: [
          "Toolboxes needed: Image Processing Toolbox (most image functions), Signal Processing Toolbox (spectrograms, filters), Statistics and Machine Learning Toolbox (PCA, ROC curves), Audio Toolbox (MFCC) and Computer Vision Toolbox (face detection). Type ver to see which are installed.",
          "Free alternative: GNU Octave with the image and signal packages runs most of the image examples. Some functions differ, and face detection and MFCC are not built in.",
          "Help: doc histeq or help histeq shows the exact syntax for your version. Check function names this way before a lab, because toolboxes change between releases.",
        ],
      },
      {
        type: "note",
        heading: "Explanation: MATLAB for someone who has never programmed",
        text: "MATLAB is a program that performs mathematical operations and displays results. A command is an instruction to the computer. A variable is a named place to hold a value, like a labelled container. Type 2+3 in the Command Window and press Enter; the answer is 5. Type a = 5; to store 5 in a. The semicolon suppresses the printed output, not the calculation. Type a to inspect it.",
        items: [
          "A function is a reusable operation. For example, sqrt(9) gives 3. A script is a saved sequence of commands in an .m file. Open the editor, save your script in your current folder, then run it. Put the example image or audio in that folder, or specify its full path. File names in the manual such as finger.png are placeholders for actual files you must supply. A toolbox adds specialist functions; use ver and help to check availability in your installation.",
          "MATLAB is the manual’s main tool. Octave can help with basic practice, but specialist commands may not be available. Use only images or voice samples you have permission to process.",
        ],
      },
      {
        type: "table",
        headers: ["Task", "MATLAB command", "Notes"],
        rows: [
          [
            "Read an image",
            "I = imread('finger.png');",
            "Grayscale → M × N matrix; colour → M × N × 3",
          ],
          ["Show it", "imshow(I)", "figure opens a new window"],
          ["Size and type", "size(I), class(I)", "Usually uint8 (0–255)"],
          ["Colour to grey", "G = rgb2gray(I);", "Uses the 0.299/0.587/0.114 weights"],
          [
            "Convert to double",
            "D = im2double(G);",
            "Values become 0–1, needed for arithmetic",
          ],
          ["Read one pixel", "G(100, 50)", "Row 100, column 50"],
          ["Crop", "C = G(50:200, 80:250);", "Rows then columns"],
          ["Save", "imwrite(G, 'grey.png');", ""],
        ],
        heading: "3.2 Images as matrices — Table 3.1: MATLAB commands for working with images",
      },
      {
        type: "note",
        heading: "Explanation: Reading the image commands",
        text: "In I = imread('finger.png'); the function opens the named file and stores its image values in I. imshow(I) displays them. size(I) reports the dimensions; class(I) reports the numeric data type. A grayscale matrix with 3 rows and 4 columns contains 12 pixels. An RGB array adds a third dimension of size 3, one channel per colour.",
        items: [
          "uint8 stores whole numbers from 0 through 255. im2double converts uint8 brightness values to decimals between 0 and 1, so 128 becomes approximately 0.502. rgb2gray converts an RGB image to grayscale; if an image is already grayscale, skip that conversion. MATLAB indexes matrices starting at 1: G(100,50) selects row 100 and column 50. G(50:200,80:250) selects the indicated inclusive ranges. A colon creates a range, and a comma separates dimensions. imwrite saves the array as an image file.",
          "Try a tiny matrix: A = [10 20 30; 40 50 60];. Spaces separate entries within a row; the semicolon inside brackets starts a new row. A(2,3) gives 60, size(A) gives [2 3], and A(:,2) returns the entire second column. The colon by itself means all entries along that dimension.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-20.png`,
        width: 1357,
        height: 451,
        alt: "Learning illustration 3A. Relate MATLAB matrix values to pixel brightness. MATLAB uses row and column indexing, starting at 1.",
        caption: "Learning illustration 3A. Relate MATLAB matrix values to pixel brightness. MATLAB uses row and column indexing, starting at 1.",
      },
      {
        type: "table",
        headers: ["Task", "MATLAB command"],
        rows: [
          ["Histogram", "imhist(G)"],
          ["Histogram equalisation", "E = histeq(G);"],
          ["CLAHE (adaptive)", "A = adapthisteq(G);"],
          ["Contrast stretch", "S = imadjust(G);"],
          ["Gamma correction", "Gm = imadjust(G, [], [], 0.5);"],
          ["Negative", "N = imcomplement(G);"],
          ["Add salt-and-pepper noise", "Nz = imnoise(G, 'salt & pepper', 0.05);"],
          ["Median filter", "M = medfilt2(Nz, [3 3]);"],
          ["Gaussian filter", "Gs = imgaussfilt(G, 1.5);"],
          ["Custom kernel", "h = fspecial('average', 3); F = imfilter(G, h);"],
          ["Gabor filter", "[mag, ph] = imgaborfilt(G, wavelength, orientation);"],
        ],
        heading: "3.3 Enhancement and filtering — Table 3.2: MATLAB commands for enhancement and filtering",
      },
      {
        type: "note",
        heading: "Explanation: What the enhancement commands do",
        text: "imhist counts brightness values and draws a histogram. histeq applies histogram equalisation; adapthisteq applies contrast-limited adaptive equalisation. imadjust(G) stretches intensities; imadjust(G,[],[],0.5) uses a gamma of 0.5 with default input and output ranges (the empty brackets indicate defaults). imcomplement reverses brightness values.",
        items: [
          "imnoise adds artificial noise for testing. In the example, density 0.05 means a nominal 5% of pixels are affected by salt-and-pepper noise. medfilt2(Nz,[3 3]) takes the median of a 3-by-3 neighbourhood. imgaussfilt(G,1.5) applies Gaussian smoothing with standard deviation 1.5 pixels. fspecial creates a filter kernel, and imfilter applies it to an image. imgaborfilt returns the magnitude and phase of responses at a specified wavelength (ridge spacing in pixels) and orientation (angle in degrees); define these inputs first, for example wavelength = 8; orientation = 45;. Magnitude describes strength, while phase describes position within the wave cycle.",
        ],
      },
      {
        type: "table",
        headers: ["Task", "MATLAB command"],
        rows: [
          ["Otsu threshold", "T = graythresh(G); BW = imbinarize(G, T);"],
          ["Adaptive (local) threshold", "BW = imbinarize(G, 'adaptive');"],
          ["Edges", "E = edge(G, 'sobel'); or edge(G, 'canny')"],
          [
            "Erode / dilate",
            "se = strel('disk', 1); imerode(BW, se); imdilate(BW, se);",
          ],
          ["Open / close", "imopen(BW, se); imclose(BW, se);"],
          ["Thin to skeleton", "T = bwmorph(BW, 'thin', Inf);"],
          [
            "Find circles (iris, pupil)",
            "[centres, radii] = imfindcircles(G, [20 60]);",
          ],
          ["Detect faces", "det = vision.CascadeObjectDetector; box = det(I);"],
        ],
        heading: "3.4 Segmentation and morphology — Table 3.3: MATLAB commands for segmentation and morphology",
      },
      {
        type: "note",
        heading: "Explanation: Reading the segmentation commands",
        text: "graythresh(G) chooses an Otsu threshold expressed on the normalised 0-to-1 scale. imbinarize(G,T) uses it to create a logical image: 1 is true, 0 is false. For an 8-bit image a threshold of 0.5 corresponds roughly to brightness 127.5. The adaptive option selects cut-offs based on local neighbourhoods. edge(G,'sobel') and edge(G,'canny') return binary edge maps.",
        items: [
          "strel('disk',1) makes a small disk-shaped structuring element. imerode, imdilate, imopen and imclose perform the operations explained in Lecture 2. bwmorph(BW,'thin',Inf) keeps thinning until no further change occurs; Inf means infinity. imfindcircles looks for circular structures within the given radius range, here 20–60 pixels. Its two outputs give centre coordinates and radii. vision.CascadeObjectDetector creates a detector; det(I) returns boxes for detected faces. Detection is not identity recognition.",
        ],
      },
      {
        type: "text",
        heading: "3.5 Worked script: fingerprint pre-processing",
        text: "This script takes a fingerprint image through the main Lecture 2 steps and displays each stage. Ridges are dark in most sensor images, so the binary image is inverted before thinning.",
      },
      {
        type: "code",
        language: "matlab",
        code: "% Fingerprint pre-processing demo\nI  = imread('finger.png');          % load\nif size(I,3) == 3, I = rgb2gray(I); end\nI  = im2double(I);\nE  = adapthisteq(I);                 % enhance contrast\nM  = medfilt2(E, [3 3]);             % remove specks\nBW = imbinarize(M, 'adaptive');      % local threshold\nBW = ~BW;                            % ridges become white (1)\nBW = bwareaopen(BW, 20);             % remove tiny blobs\nSk = bwmorph(BW, 'thin', Inf);       % one-pixel-wide ridges\n\nsubplot(2,3,1), imshow(I),  title('Original')\nsubplot(2,3,2), imshow(E),  title('CLAHE')\nsubplot(2,3,3), imshow(M),  title('Median')\nsubplot(2,3,4), imshow(BW), title('Binary')\nsubplot(2,3,5), imshow(Sk), title('Skeleton')",
      },
      {
        type: "note",
        heading: "Explanation: Walk through the fingerprint script line by line",
        text: "% begins a comment for the human reader. imread loads the fingerprint. size(I,3) checks how many colour channels exist; if there are three, rgb2gray converts it. The if condition executes its contents only when true; == checks equality, while = assigns a value. end closes the conditional block.",
        items: [
          "im2double changes I to decimal values suitable for image arithmetic. adapthisteq(I) creates an enhanced image E. medfilt2(E,[3 3]) creates M, the filtered image. imbinarize(M,'adaptive') separates light and dark areas. BW = ~BW reverses the logical values so dark fingerprint ridges become 1. bwareaopen(BW,20) removes connected foreground regions smaller than 20 pixels. bwmorph(BW,'thin',Inf) produces the one-pixel-wide skeleton Sk.",
          "subplot(2,3,1) creates a grid of 2 rows and 3 columns and selects the first plotting location. imshow(I) displays I; title('Original') labels it. Subsequent subplot calls choose positions 2–5 to show CLAHE, median, binary and skeleton outputs. The sixth position is unused. Run the script with a suitable grayscale or RGB fingerprint file. The intermediate outputs help you diagnose problems before matching.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-21.png`,
        width: 1444,
        height: 291,
        alt: "Learning illustration 3B. Representative processing stages on synthetic ridges; generated independently, not screenshots of MATLAB execution.",
        caption: "Learning illustration 3B. Representative processing stages on synthetic ridges; generated independently, not screenshots of MATLAB execution.",
      },
      {
        type: "note",
        heading: "Validation note: MATLAB image lab prerequisites",
        text: "Place the sample image in the current folder or supply its full path. Use a licensed public fingerprint dataset or a synthetic image; do not collect classmates’ biometrics casually. The script assumes dark ridges on a lighter background. Inspect the binary image before thinning: invert only if needed. im2double scales ordinary integer image types, whereas an already-double image is not automatically rescaled. Check the data range. [V2]",
      },
      {
        type: "text",
        heading: "3.6 Worked script: finding minutiae by crossing number",
        text: "On the skeleton, each ridge pixel's 8 neighbours P1…P8 (taken in order around it) give the crossing number CN = ½ Σ |Pᵢ − Pᵢ₊₁|, with P9 = P1. CN = 1 is a ridge ending and CN = 3 is a bifurcation (Lecture 4).",
      },
      {
        type: "code",
        language: "matlab",
        code: "% Minutiae by crossing number on skeleton Sk\n[r, c] = size(Sk);\nendings = []; bifs = [];\nfor i = 2:r-1\n  for j = 2:c-1\n    if Sk(i,j)\n      P = [Sk(i-1,j) Sk(i-1,j+1) Sk(i,j+1) Sk(i+1,j+1) ...\n           Sk(i+1,j) Sk(i+1,j-1) Sk(i,j-1) Sk(i-1,j-1)];\n      CN = sum(abs(P - [P(2:end) P(1)])) / 2;\n      if CN == 1, endings = [endings; j i]; end\n      if CN == 3, bifs    = [bifs;    j i]; end\n    end\n  end\nend\nimshow(Sk), hold on\nplot(endings(:,1), endings(:,2), 'ro')\nplot(bifs(:,1),    bifs(:,2),    'g+')\ntitle('Red = ridge endings, green = bifurcations')",
      },
      {
        type: "text",
        text: "Expect many false minutiae near the image border and at breaks in the ridges. Removing them is part of Lab 4.",
      },
      {
        type: "note",
        heading: "Explanation: Crossing number: count the branches, then understand the code",
        text: "Picture a 3-by-3 neighbourhood with a ridge pixel in the centre. Start at its upper neighbour P1 and move clockwise around the eight neighbours. Count each time the value changes from 0 to 1 or 1 to 0, including the return from P8 to P1. Divide that count by 2, because each connected run of 1s contributes two transitions. CN = ½ Σ |Pᵢ − Pᵢ₊₁|: Σ means add, and absolute-value bars mean ignore negative signs. For an ending the neighbour sequence [1 0 0 0 0 0 0 0] has two changes, so CN = 1.",
        items: [
          "[r,c] = size(Sk) gives the number of rows and columns. endings = []; bifs = []; starts empty arrays for results. The outer for loop moves through rows 2 to r−1 and the inner loop moves through columns 2 to c−1, skipping the image border. if Sk(i,j) selects only a foreground ridge pixel. P collects its eight neighbours clockwise, starting above it. The ... notation continues a MATLAB statement onto the next line.",
          "P(2:end) selects positions 2 through 8. [P(2:end) P(1)] shifts the neighbour sequence by one and wraps the first value around. Subtract the shifted sequence from P, use abs to remove signs, sum the eight differences and divide by 2. If CN == 1, append [j i] to endings; if CN == 3, append it to bifs. The row separator semicolon stacks each new pair below the previous ones. Coordinates are stored as x = column, y = row for plotting.",
          "imshow displays the skeleton; hold on allows markers to be added without replacing the image. endings(:,1) selects all x coordinates, endings(:,2) selects all y coordinates, and ro means red circles. g+ means green plus signs. If no points are found, an empty array may need a guard before plotting (e.g., if ~isempty(endings), ... end). These are candidate minutiae, not automatically reliable ones.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-22.png`,
        width: 1407,
        height: 500,
        alt: "Learning illustration 3C. Three idealised 3-by-3 skeleton neighbourhoods; outlined centre is the pixel being examined.",
        caption: "Learning illustration 3C. Three idealised 3-by-3 skeleton neighbourhoods; outlined centre is the pixel being examined.",
      },
      {
        type: "note",
        heading: "Validation note: Safer minutiae plotting (optional replacement lines for a lab copy)",
        text: "If no ridge endings or bifurcations are found, indexing an unshaped empty array can fail. The original code above is preserved. In your own MATLAB script, initialise with zeros(0,2) and plot only when nonempty. The following lines are supplementary and have been reviewed but not executed in MATLAB.",
        items: [
          "endings = zeros(0,2); bifs = zeros(0,2); % before loops",
          "% After the loops and imshow(Sk), hold on:",
          "if ~isempty(endings)",
          "plot(endings(:,1),endings(:,2),'ro');",
          "end",
          "if ~isempty(bifs)",
          "plot(bifs(:,1),bifs(:,2),'g+');",
          "end",
          "hold off",
        ],
      },
      {
        type: "table",
        headers: ["Task", "MATLAB command"],
        rows: [
          [
            "Read audio",
            "[x, fs] = audioread('voice.wav'); (x = samples, fs = sampling rate)",
          ],
          ["Play it", "sound(x, fs)"],
          [
            "Record from microphone",
            "rec = audiorecorder(16000, 16, 1); recordblocking(rec, 3); x = getaudiodata(rec);",
          ],
          ["Plot waveform", "t = (0:length(x)-1)/fs; plot(t, x)"],
          ["Spectrogram", "spectrogram(x, hamming(400), 240, 512, fs, 'yaxis')"],
          ["MFCC features", "coeffs = mfcc(x, fs); (Audio Toolbox)"],
          ["Frame energy", "buffer(x, 400, 240) then sum of squares per column"],
        ],
        heading: "3.7 Signals: working with voice — Table 3.4: MATLAB commands for audio and voice",
      },
      {
        type: "note",
        heading: "Explanation: Audio commands and what their graphs mean",
        text: "[x,fs] = audioread(...) returns two outputs: the sample array x and sampling frequency fs. sound(x,fs) plays the recording at the correct rate. audiorecorder(16000,16,1) sets the sample rate, bit depth and one channel. recordblocking(rec,3) records for three seconds before continuing; getaudiodata retrieves the samples.",
        items: [
          "For mono audio, length(x) counts samples. 0:length(x)-1 creates the sample indices from zero; dividing each by fs converts them to seconds. plot(t,x) shows how amplitude changes with time. For multichannel files, select or convert to mono before applying this simple example.",
          "spectrogram(x,hamming(400),240,512,fs,'yaxis') uses a 400-sample Hamming window, 240-sample overlap, 512-point FFT and sampling frequency fs. With fs = 16000, the window is 25 ms and the step is 10 ms. The FFT size controls the frequency grid; zero-padding to 512 does not create additional true signal detail. mfcc computes feature coefficients for successive frames. buffer separates the samples into overlapping columns; sum of squares per column gives a simple energy measure.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-23.png`,
        width: 1443,
        height: 578,
        alt: "Learning illustration 3D. Waveform and spectrogram of a synthetic two-frequency sound, not actual speech or a MATLAB screenshot.",
        caption: "Learning illustration 3D. Waveform and spectrogram of a synthetic two-frequency sound, not actual speech or a MATLAB screenshot.",
      },
      {
        type: "text",
        text: "Worked script: comparing two speakers.",
      },
      {
        type: "code",
        language: "matlab",
        code: "[a, fs] = audioread('speakerA.wav');\n[b, ~]  = audioread('speakerB.wav');\nfa = mean(mfcc(a, fs), 1);           % average MFCC vector for A\nfb = mean(mfcc(b, fs), 1);           % average MFCC vector for B\nd  = norm(fa - fb);                  % Euclidean distance\nfprintf('Distance between speakers = %.2f\\n', d);",
      },
      {
        type: "text",
        text: "This averaging approach is crude but shows the idea: two recordings of the same person should give a smaller distance than recordings of different people.",
      },
      {
        type: "note",
        heading: "Explanation: How the speaker-comparison script works",
        text: "[a,fs] = audioread(...) loads speaker A and the sample rate; [b,~] loads B and discards the second returned value. The tilde here means ignore this output. Both recordings must have the same sample rate for this script to be meaningful; otherwise read both rates and resample as needed. Use mono recordings and compatible feature settings.",
        items: [
          "mfcc(a,fs) returns rows of feature coefficients for frames. mean(...,1) averages each column, producing a single feature vector per speaker. norm(fa-fb) calculates Euclidean distance, the straight-line distance in feature space. For a simple example, A = [2 3] and B = [5 7]. Their difference is [−3 −4]; distance = √(9+16) = 5. A smaller distance means greater similarity in these particular features, not proof of identity. fprintf prints the distance; %.2f formats it to two decimal places, and the backslash-n escape starts a new line.",
          "The manual calls this approach crude because averaging loses information and voice changes with noise, illness and recording equipment. A real system needs suitable models, thresholds and testing.",
        ],
      },
      {
        type: "note",
        heading: "Validation note: Voice script: compatible audio and explicit features",
        text: "Read both sampling frequencies, make both recordings mono, and resample to the same rate. The default mfcc output includes log energy in addition to the usual 13 coefficients; explicitly setting LogEnergy to ignore gives 13 coefficients with the default NumCoeffs. The following optional teaching variant requires Audio Toolbox and, if resampling is needed, Signal Processing Toolbox. Use nonempty recordings of adequate length and the same recording conditions. This is a demonstration of feature distance, not an authentication product. [V3]",
        items: [
          "[a,faHz] = audioread('speakerA.wav');",
          "[b,fbHz] = audioread('speakerB.wav');",
          "a = mean(a,2); b = mean(b,2);",
          "fs = 16000;",
          "if faHz ~= fs, a = resample(a,fs,faHz); end",
          "if fbHz ~= fs, b = resample(b,fs,fbHz); end",
          "A = mfcc(a,fs,'LogEnergy','ignore');",
          "B = mfcc(b,fs,'LogEnergy','ignore');",
          "d = norm(mean(A,1)-mean(B,1));",
          "fprintf('Feature distance = %.2f\\n',d);",
        ],
      },
      {
        type: "text",
        heading: "3.8 Performance analysis in MATLAB",
        text: "Given vectors of genuine and impostor scores (Lecture 11):",
      },
      {
        type: "code",
        language: "matlab",
        code: "gen = [92 88 85 81 78 74 70 66 58 45];\nimp = [12 18 22 25 30 35 41 48 55 63];\nt   = 0:1:100;\nFMR  = arrayfun(@(k) mean(imp >= k), t);\nFNMR = arrayfun(@(k) mean(gen <  k), t);\nplot(t, FMR, t, FNMR), legend('FMR','FNMR'), xlabel('Threshold')\n[~, i] = min(abs(FMR - FNMR));\nfprintf('EER about %.0f%% at threshold %d\\n', 100*FMR(i), t(i));",
      },
      {
        type: "text",
        text: "The Statistics Toolbox function perfcurve also draws ROC curves directly from labels and scores.",
      },
      {
        type: "note",
        heading: "Explanation: Understand the performance-analysis code",
        text: "gen and imp store genuine and impostor similarity scores. A genuine comparison is between samples of the same person; an impostor comparison is between different people. t = 0:1:100 creates thresholds from 0 through 100 in steps of 1. A comparison is accepted when its score is at least the threshold.",
        items: [
          "arrayfun applies the supplied anonymous function to every threshold k. @(k) defines a small function with k as its input. imp >= k produces a row of true/false values; mean counts the fraction that are true, giving the false match rate (FMR). gen < k counts genuine scores below the threshold, giving the false non-match rate (FNMR). At threshold 56, only impostor score 63 is accepted and only genuine score 45 is rejected: each error rate is 1/10 = 0.1 = 10%.",
          "plot draws the two curves; legend names them and xlabel labels the horizontal axis. abs(FMR-FNMR) gives the non-negative difference between rates at every threshold. min returns the smallest difference and its index i; [~,i] ignores the minimum itself. EER (equal error rate) is where the two rates are equal or closest. For these scores the first exact equality occurs at threshold 56 with 10% for each. fprintf formats the result. perfcurve can make a receiver operating characteristic (ROC) curve from labelled comparison scores.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-24.png`,
        width: 1443,
        height: 506,
        alt: "Learning illustration 3E. Error curves calculated from the exact scores in section 3.8; this is an illustrative dataset, not a real evaluation.",
        caption: "Learning illustration 3E. Error curves calculated from the exact scores in section 3.8; this is an illustrative dataset, not a real evaluation.",
      },
      {
        type: "note",
        heading: "Validation note: EER on a discrete threshold grid",
        text: "For the original scores, the equal-error region is 55 < t ≤ 58 and EER is 10%; the integer-grid script first finds t = 56. With other data the curves may not meet exactly. The nearest-grid estimate is not automatically a true EER; report the threshold, both rates and the interpolation method if used. For distance scores, reverse the decision inequality or negate the scores first.",
      },
      {
        type: "bullets",
        heading: "Summary",
        items: [
          "In MATLAB an image is a matrix and audio is a vector; indexing, arithmetic and plotting work directly on them.",
          "Toolbox functions cover every Lecture 2 operation in one line each.",
          "A short script can take a fingerprint from raw image to minutiae, or compare two voices.",
        ],
      },
      {
        type: "bullets",
        heading: "Exercises for Lecture 3",
        items: [
          "(Lab) Load a colour face image, convert it to grey, and display the image and its histogram side by side. Then apply histeq and adapthisteq and describe the difference.",
          "(Lab) Add salt-and-pepper noise at densities 0.02, 0.05 and 0.10 to a fingerprint. Remove it with a 3 × 3 mean filter (fspecial('average',3)) and a 3 × 3 median filter. Which works better at each density?",
          "(Lab) Apply Sobel and Canny edge detection to a face image. Which gives cleaner outlines of the eyes and mouth?",
          "(Lab) Run the fingerprint pre-processing script in 3.5 on two different prints. Count the minutiae found by the script in 3.6. Why are some of them false?",
          "(Lab) Use imfindcircles to locate the pupil in an eye image. Try different radius ranges and report which works.",
          "(Lab) Record yourself saying \"My voice is my password\" three times, and a classmate once (with consent). Plot spectrograms of all four and compute the MFCC distances using the script in 3.7. Is your own distance smaller?",
          "(Lab) Run the script in 3.8 and plot FMR and FNMR against threshold. Read off the EER.",
          "Write MATLAB statements to: (a) crop the top-left 100 × 100 pixels of image G; (b) find the maximum grey level in G; (c) count the pixels brighter than 200.",
          "Explain why im2double is used before arithmetic on a uint8 image. What goes wrong if you compute (G1 + G2)/2 on two uint8 images?",
        ],
      },
      {
        type: "note",
        heading: "Explanation: Practical checklist before moving to Lecture 4",
        text: "First try each command independently and inspect the variable size and type. Make sure your input files exist and the necessary toolboxes are available. When something fails, read the first error message, check the relevant line and use help with the function name. Keep the original image unchanged so that you can compare the processed output against it.",
        items: [
          "For the exercises, record your observations, not just your final plots. If two filters produce different results, explain what each preserves and what it removes. For the uint8 arithmetic exercise, remember that adding two large integer values can saturate at 255 before division. For example, the true average of 200 and 200 is 200, but a saturated sum of 255 divided by 2 is about 128. Convert to double before arithmetic when appropriate. Use consented or synthetic data in all biometric experiments.",
        ],
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────
  //  TOPIC 4 — HANDS: FINGERPRINTS, PALMS AND HAND GEOMETRY
  // ─────────────────────────────────────────────────────────────────
  {
    number: "4",
    title: "Hands: fingerprints, palms and hand geometry",
    sections: [
      {
        type: "text",
        text: "Fingerprints are the most widely deployed biometric because they are distinctive, permanent from before birth, and cheap to capture; palmprints and hand geometry use the same hand but trade accuracy for convenience.",
      },
      {
        type: "text",
        text: "Objectives. Students should be able to: describe fingerprint features at three levels; compare fingerprint sensor types; explain each stage of the fingerprint recognition pipeline, including minutiae extraction by crossing number; compute a simple minutiae match score; and compare palmprint, hand geometry and vein recognition.",
      },
      {
        type: "text",
        heading: "4.1 Fingerprint anatomy",
        text: "A fingerprint is the pattern of raised ridges and lower valleys on the fingertip. Features are described at three levels:",
      },
      {
        type: "table",
        headers: ["Level", "What it describes", "Examples", "Used for"],
        rows: [
          [
            "Level 1 (global)",
            "Overall ridge flow pattern",
            "Arch, loop, whorl; core and delta points",
            "Classification; narrowing a database search",
          ],
          [
            "Level 2 (local)",
            "Points where ridges change",
            "Ridge endings, bifurcations (minutiae)",
            "Matching in almost all automated systems",
          ],
          [
            "Level 3 (fine)",
            "Ridge detail",
            "Sweat pores, ridge edge shape, scars",
            "Forensics; needs 1000 ppi",
          ],
        ],
        heading: "Table 4.1: Levels of fingerprint features",
      },
      {
        type: "text",
        text: "Pattern classes. The Henry system and NIST training material classify prints as (NIST AFIS training):",
      },
      {
        type: "bullets",
        items: [
          "Arch: ridges enter one side and leave the other, rising in the middle (plain or tented). No delta.",
          "Loop: ridges enter, curve back and leave on the same side (left or right loop). One delta. Loops are the most common class.",
          "Whorl: circular or spiral ridges (plain, central pocket, double loop, accidental). Usually two deltas.",
        ],
      },
      {
        type: "text",
        text: "The core is the centre of the pattern; a delta is a triangular meeting point of three ridge flows.",
      },
      {
        type: "text",
        text: "Minutiae. The two main types are the ridge ending (a ridge stops) and the bifurcation (a ridge splits in two). Each minutia is stored as (x, y, θ, type), where θ is the local ridge direction. A good-quality rolled print has many dozens of minutiae; a small phone sensor sees far fewer, which is why phones enrol several partial views of the same finger.",
      },
      {
        type: "note",
        heading: "Explanation: Reading the fingerprint like a map",
        text: "Place your fingertip near a light and look closely: the raised lines are ridges and the spaces between them are valleys. Think of Level 1 as the map of an entire town, Level 2 as the road junctions and dead ends, and Level 3 as the small details on each road. An arch, loop or whorl narrows the search but cannot uniquely identify a person. A ridge ending stops; a bifurcation branches into two.",
        items: [
          "A minutia is recorded as (x, y, θ, type): x and y locate the feature on the image grid, θ is its direction in degrees, and type says ending or branching. For example (24, 36, 90°, ending) describes a point 24 pixels across and 36 down, with a vertical direction under the chosen coordinate convention. A template is a list of such features, not necessarily the photograph itself. Pores require finer resolution; ppi means pixels per inch.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-25.png`,
        width: 1200,
        height: 440,
        alt: "Reading the fingerprint like a map — original educational schematic or chart.",
        caption: "Supplementary figure 4.1 • Reading the fingerprint like a map.",
      },
      {
        type: "table",
        headers: ["Sensor", "How it works", "Strengths", "Weaknesses"],
        rows: [
          [
            "Optical",
            "Finger on glass; light and a prism form an image on a camera chip",
            "Cheap, proven, large capture area",
            "Bulky; affected by dry or oily fingers; easier to fool with moulds",
          ],
          [
            "Capacitive",
            "Silicon chip measures charge differences between ridges and valleys",
            "Small, low power; harder to fool",
            "Needs a visible sensor opening",
          ],
          [
            "Ultrasonic",
            "Sound waves reflect differently from ridges and valleys",
            "Works through glass, dirt and moisture; reads depth",
            "Slower and more expensive",
          ],
          [
            "Thermal",
            "Senses temperature differences",
            "Fast, compact",
            "Image fades as finger and sensor reach the same temperature",
          ],
        ],
        heading: "4.2 Fingerprint sensors — Table 4.2: Fingerprint sensor types",
      },
      {
        type: "text",
        text: "Source: ALLPCB. Capture modes also differ: flat (finger pressed), rolled (nail to nail, used in police records), slap (four fingers at once, used in NIN enrolment) and contactless (camera photo of the finger).",
      },
      {
        type: "note",
        heading: "Explanation: How a scanner turns a finger into numbers",
        text: "An optical sensor uses light rather like a camera. A capacitive sensor measures changes in an electrical property called capacitance: ridges close to the sensor affect it differently from valleys farther away. An ultrasonic sensor sends sound pulses and measures reflected signals; thermal sensors respond to differences in heat transfer. Each creates a grid of measured values which can be processed as an image.",
        items: [
          "A flat impression captures the area touching the surface; rolling a finger captures more of its sides. A slap scanner captures several fingers together. Contactless capture introduces perspective and lighting challenges. The best sensor depends on cost, size, skin condition and the strength of its anti-spoofing controls; no sensor type is automatically secure.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-26.png`,
        width: 1200,
        height: 375,
        alt: "How a scanner turns a finger into numbers — original educational schematic or chart.",
        caption: "Supplementary figure 4.2 • How a scanner turns a finger into numbers.",
      },
      {
        type: "bullets",
        heading: "4.3 The fingerprint recognition pipeline",
        items: [
          "Capture at 500 ppi, grey scale.",
          "Segmentation: separate the print from the background. Fingerprint blocks have high grey-level variance; background blocks are flat.",
          "Normalisation: adjust each image to a standard mean and variance of grey level.",
          "Orientation estimation: estimate the ridge direction in each 16 × 16 block from Sobel gradients.",
          "Frequency estimation: measure the ridge spacing in each block (about 10 pixels at 500 ppi).",
          "Gabor enhancement: filter each block with a Gabor filter tuned to its direction and frequency. This joins broken ridges along the ridge direction and separates ridges from valleys across it (Hong, Wan and Jain, 1998).",
          "Binarisation: threshold to black and white, using local (block) thresholds.",
          "Thinning: reduce ridges to one-pixel-wide lines.",
          "Minutiae extraction: scan the skeleton with the crossing number.",
          "Post-processing: remove false minutiae (border points, short spurs, small holes, broken ridges).",
          "Matching: align the query minutiae with the template and count the pairs that agree.",
        ],
      },
      {
        type: "note",
        heading: "Explanation: From a smudged image to useful features",
        text: "Imagine tracing a faint pencil drawing. First isolate the drawing, adjust its brightness, find the direction of the lines and make the lines clearer. The computer does something similar. A 16 × 16 block contains 256 pixels. Orientation is the local direction of the ridges; frequency is how often ridges repeat across them. If ridges are 10 pixels apart, the local frequency is roughly 1/10 = 0.1 cycles per pixel.",
        items: [
          "Gabor filtering is tuned to the local spacing and direction, like a comb following the ridges. Binarisation makes two classes, and thinning turns each ridge into a one-pixel-wide skeleton. A crossing-number scan marks potential endings and branches. Removing border points and short spurs prevents noise from being treated as identity evidence. Each step matters: thinning a dirty image can create false branches that survive into matching.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-27.png`,
        width: 1200,
        height: 320,
        alt: "From a smudged image to useful features — original educational schematic or chart.",
        caption: "Supplementary figure 4.3 • From a smudged image to useful features.",
      },
      {
        type: "text",
        heading: "4.4 Minutiae extraction: the crossing number",
        text: "For a ridge pixel P on the skeleton, read its eight neighbours in order around it as P1 … P8 (each 0 or 1), and set P9 = P1. The crossing number is:",
      },
      {
        type: "math",
        tex: "CN=\\frac{1}{2}\\sum_{i=1}^{8} \\left|{P}_{i}-{P}_{i+1}\\right|",
        caption: "Equation (4.1)",
      },
      {
        type: "table",
        headers: ["CN", "Meaning"],
        rows: [
          ["0", "Isolated point (noise)"],
          ["1", "Ridge ending"],
          ["2", "Continuing ridge (not a minutia)"],
          ["3", "Bifurcation"],
          ["4", "Crossing"],
        ],
        heading: "Table 4.3: Crossing number values and their meaning",
      },
      {
        type: "text",
        text: "Source: Bansal et al..",
      },
      {
        type: "text",
        text: "Worked example 4.1. Neighbours 0, 0, 1, 0, 0, 0, 0, 0 (then back to 0). The changes are 0→1 and 1→0, so Σ|Pᵢ − Pᵢ₊₁| = 2 and CN = 1: a ridge ending.",
      },
      {
        type: "text",
        text: "Worked example 4.2. Neighbours 1, 0, 0, 1, 0, 0, 1, 0 (then back to 1). Changes occur at 1→0, 0→1, 1→0, 0→1, 1→0 and 0→1: six in total, so CN = 3: a bifurcation.",
      },
      {
        type: "note",
        heading: "Explanation: Counting changes around a pixel",
        text: "Think of walking clockwise around eight squares surrounding a black centre pixel, with 1 meaning ridge and 0 meaning background. Compare every neighbouring pair, including the last with the first. Each change contributes 1; a repeated value contributes 0. The sum counts entering and leaving groups of ridge pixels, so divide by two: CN = ½ × sum of the eight absolute differences.",
        items: [
          "Try 1, 1, 0, 0, 0, 0, 0, 0. The first two ones form one connected run. There is one exit (1→0) and one entry when returning to the first value (0→1). CN = 2/2 = 1. For 1,0,1,0,1,0,0,0 there are six transitions, so CN = 3. Counting the number of ones alone would be wrong. The centre must be a ridge pixel in a thinned, foreground-as-1 image.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-28.png`,
        width: 1200,
        height: 400,
        alt: "Counting changes around a pixel — original educational schematic or chart.",
        caption: "Supplementary figure 4.4 • Counting changes around a pixel.",
      },
      {
        type: "text",
        heading: "4.5 Minutiae matching",
        text: "Two impressions of the same finger are never identical: the finger is placed at a different position and angle, skin stretches, and some minutiae appear in one impression and not the other. A matcher therefore:",
      },
      {
        type: "bullets",
        items: [
          "Aligns the two minutiae sets, finding the rotation and shift that best overlays them (often using a reference minutia or the core).",
          "Pairs minutiae: a query minutia matches a template minutia if their positions are within a distance tolerance (for example, 15 pixels) and their directions within an angle tolerance (for example, 20°).",
          "Scores the result. One simple score is the fraction of minutiae paired:",
        ],
      },
      {
        type: "math",
        tex: "S=\\frac{2\\,{n}_{\\text{paired}}}{{n}_{\\text{template}}+{n}_{\\text{query}}}",
        caption: "Equation (4.2)",
      },
      {
        type: "text",
        text: "Worked example 4.3. The template has 40 minutiae and the query has 32. After alignment, 26 pairs fall within tolerance. S = (2 × 26) ÷ (40 + 32) = 52 ÷ 72 ≈ 0.72. If the decision threshold is 0.5, the claim is accepted. A different finger might give 6 chance pairs: S = 12 ÷ 72 ≈ 0.17, rejected.",
      },
      {
        type: "note",
        heading: "Explanation: Why matching is not an exact photograph comparison",
        text: "Two impressions of your finger may look shifted or tilted. Alignment moves and rotates one set of feature points so corresponding points line up. A tolerance is an allowed difference, such as a small distance between corresponding points or a small angle difference. The matcher does not require exact coordinates. A good match should pair features consistently rather than count one feature repeatedly.",
        items: [
          "For the manual's score, S = 2m/(n₁+n₂), m is the number of paired minutiae and n₁, n₂ are the two feature counts. Suppose 20 and 30 features are available and 15 pair: S = 30/50 = 0.60. At a similarity threshold of 0.55, accept; at 0.70, reject. The 0.60 is a score, not necessarily a 60% probability of identity.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-29.png`,
        width: 1200,
        height: 380,
        alt: "Why matching is not an exact photograph comparison — original educational schematic or chart.",
        caption: "Supplementary figure 4.5 • Why matching is not an exact photograph comparison.",
      },
      {
        type: "text",
        heading: "4.6 Palmprint recognition",
        text: "The palm has the same ridge skin as fingers, plus large principal lines (heart, head and life lines), wrinkles and texture. Civil systems capture low-resolution palm images (about 100–150 dpi) and match line and texture features; forensic systems capture high-resolution palm ridges like fingerprints (Kong et al. survey). A well-known method, PalmCode, applies a Gabor filter to the palm and compares phase bits by Hamming distance, the same idea as the IrisCode (Lecture 6). The palm's larger area gives more distinctive information than one finger, but scanners are bigger. Palm prints matter in forensics because many crime-scene marks are palm marks; the FBI's NGI holds tens of millions of them.",
      },
      {
        type: "note",
        heading: "Explanation: Why the palm provides more information",
        text: "Look at the large creases in your palm and the fine ridges between them. A palmprint matcher can use either these large lines and texture at lower resolution, or tiny ridge details at higher resolution. The scanner captures a region of interest (the chosen part of the palm), then normalises its position before extracting features.",
        items: [
          "PalmCode represents local texture through Gabor phase bits; matching counts disagreement in comparable bits (see Lecture 6). A large palm image supplies many potential details but requires more capture area and may be inconvenient on a small mobile phone. A palm photograph is not automatically a usable high-resolution forensic print.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-30.png`,
        width: 1200,
        height: 420,
        alt: "Why the palm provides more information — original educational schematic or chart.",
        caption: "Supplementary figure 4.6 • Why the palm provides more information.",
      },
      {
        type: "text",
        heading: "4.7 Hand geometry",
        text: "Hand geometry measures the shape of the hand: finger lengths and widths, palm width and hand thickness. The hand is placed on a flat plate with guide pins, and a camera photographs it from above and the side. The measurements form a feature vector of a few dozen numbers, compared by distance.",
      },
      {
        type: "bullets",
        items: [
          "Strengths: simple, fast, small template, well accepted, works with dirty or worn fingers.",
          "Weaknesses: not distinctive enough for identification in large populations; hand shape changes with growth, weight, rings and arthritis; bulky reader.",
          "Typical use: verification for door access, staff time-and-attendance.",
        ],
      },
      {
        type: "note",
        heading: "Explanation: Measuring hand shape with a ruler",
        text: "Hand geometry does not look mainly at ridge patterns. Imagine tracing a hand outline on paper and measuring five finger lengths, palm width and thickness. Convert the measurements into an ordered list, called a feature vector. If a reference vector is (70, 75, 85) mm and a new reading is (71, 73, 85), their Euclidean distance is √(1² + (−2)² + 0²) = √5 ≈ 2.24 mm. Small changes may come from measurement, not a different person.",
        items: [
          "Many people have similar hand sizes, so this method works better when checking an already claimed identity than when searching a huge population. A guided hand position makes repeat measurements more consistent.",
        ],
      },
      {
        type: "text",
        heading: "4.8 Finger and palm vein recognition",
        text: "Near-infrared light passed through or reflected from the finger or palm is absorbed by haemoglobin in the veins, so the vein pattern appears dark (ID Tech Wire). Because the pattern lies under the skin, it is hard to copy and only appears in a living, blood-filled hand. Vein readers are used in some ATMs and hospitals. They cost more than fingerprint sensors and have fewer suppliers.",
      },
      {
        type: "note",
        heading: "Explanation: Seeing a pattern beneath the skin",
        text: "Near-infrared (NIR) is light outside the visible range. A vein reader uses an appropriate NIR source and sensor; blood absorbs some wavelengths differently from surrounding tissue, producing contrast. The resulting image contains darker branching vessels rather than ordinary surface creases. Software extracts and compares the pattern after correcting position and quality.",
        items: [
          "Because the pattern is inside the hand, it is less easily collected from objects than an exposed fingerprint. However, capturing a vessel pattern is not by itself proof of liveness; a system still needs protection against sensor and digital attacks. The diagram is a schematic, not a clinical image or instructions for illuminating skin.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-31.png`,
        width: 1200,
        height: 340,
        alt: "Seeing a pattern beneath the skin — original educational schematic or chart.",
        caption: "Supplementary figure 4.8 • Seeing a pattern beneath the skin.",
      },
      {
        type: "table",
        headers: ["Trait", "Distinctiveness", "Accuracy", "Cost", "Spoof resistance", "Best use"],
        rows: [
          ["Fingerprint", "High", "High", "Low", "Medium", "Phones, banking, national ID, forensics"],
          ["Palmprint", "High", "High", "Medium", "Medium", "Forensics, access control"],
          [
            "Hand geometry",
            "Medium",
            "Medium",
            "Medium",
            "Medium",
            "Low-security verification, attendance",
          ],
          ["Finger/palm vein", "High", "High", "High", "High", "ATMs, hospitals, high-security access"],
        ],
        heading: "4.9 Comparison of hand-based biometrics — Table 4.4: Comparison of hand-based biometrics",
      },
      {
        type: "text",
        text: "Nigerian note. Many farmers, artisans and older people have worn or damaged ridges. This is a universality problem: these users may fail to enrol or fail to match on fingerprint systems such as BVN and BVAS, which is why fallback traits (face) and multiple fingers are used.",
      },
      {
        type: "note",
        heading: "Explanation: Choosing the right hand-based method",
        text: "A student attendance system values low cost and fast capture; a forensic investigation values detailed distinctive ridge information; a high-security workplace may justify an additional sensor. The ratings in Table 4.4 are qualitative, not universal measured error rates. Accuracy depends on the sensor, algorithm, population and operating threshold.",
        items: [
          "Suppose a farmer cannot provide a usable fingerprint due to worn ridges. A face-based or other accessible verification route can prevent exclusion. The lesson is to select a modality for the task, test it on the intended population and provide a safe fallback rather than assume every person can use the same trait.",
        ],
      },
      {
        type: "note",
        heading: "Validation note: Fingerprint and vein recognition limitations",
        text: "Level 1 pattern classes assist filtering or classification but are insufficient alone for reliable personal identification. Feature levels and available detail depend on resolution and sensor design. Vein capture and fingerprint capture still require quality checks, presentation attack testing and secure data paths.",
      },
      {
        type: "bullets",
        heading: "Summary",
        items: [
          "Fingerprint features exist at three levels; automated systems match Level 2 minutiae.",
          "The pipeline runs capture → enhance → binarise → thin → extract minutiae → match.",
          "The crossing number classifies skeleton points as endings (1) or bifurcations (3).",
          "Palmprints and vein patterns are highly distinctive; hand geometry is convenient but weak for identification.",
        ],
      },
      {
        type: "bullets",
        heading: "Exercises for Lecture 4",
        items: [
          "Sketch an arch, a loop and a whorl. Mark the core and delta(s) on each.",
          "Distinguish Level 1, Level 2 and Level 3 fingerprint features. Which level do phone sensors rely on, and why can they not use Level 1?",
          "Compare optical and capacitive sensors on cost, size, spoof resistance and suitability for a mobile phone.",
          "(Calc) Compute the crossing number and classify the point for neighbour sequences: (a) 1,0,1,0,0,0,0,0; (b) 0,0,0,0,0,0,0,0; (c) 1,1,0,0,0,0,0,0; (d) 1,0,1,0,1,0,0,0.",
          "(Calc) A template has 50 minutiae and a query 45. After alignment, 30 pairs match. Compute S. Would it be accepted at a threshold of 0.6?",
          "List four sources of false minutiae and state which pre-processing step reduces each.",
          "Why does a fingerprint matcher need an alignment step before counting matched minutiae?",
          "Explain why hand geometry suits a staff canteen but not a national ID database.",
          "Why is vein recognition harder to spoof than fingerprint recognition?",
          "(Lab) Using the script in Lecture 3, extract minutiae from two impressions of the same finger (FVC2002 DB1 or SOCOFing). Remove minutiae within 15 pixels of the image border and compare the counts before and after.",
        ],
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────
  //  TOPIC 5 — HEADS: FACE RECOGNITION
  // ─────────────────────────────────────────────────────────────────
  {
    number: "5",
    title: "Heads: face recognition",
    sections: [
      {
        type: "text",
        text: "Face recognition is the most natural and least intrusive biometric because any camera can capture it, and deep learning has made it accurate enough for passports, phones and banking, although pose, lighting, ageing and bias remain real problems.",
      },
      {
        type: "text",
        text: "Objectives. Students should be able to: describe the face recognition pipeline; explain Viola–Jones face detection and compute an integral image; explain face alignment; describe eigenfaces, LBP and deep embeddings; compute an LBP code and a cosine similarity; and list the main challenges.",
      },
      {
        type: "bullets",
        heading: "5.1 The face recognition pipeline",
        items: [
          "Detection: find where the faces are in the image.",
          "Alignment: rotate, scale and crop each face so the eyes sit in fixed positions.",
          "Photometric normalisation: reduce lighting effects (grey conversion, histogram equalisation).",
          "Feature extraction: represent the face as a vector (eigenface weights, LBP histogram or deep embedding).",
          "Matching: compute the distance or similarity between vectors and compare with a threshold.",
        ],
      },
      {
        type: "note",
        heading: "Explanation: Detection is not recognition",
        text: "A camera may see a classroom with ten people. Detection locates faces, drawing a rectangle around each. It does not tell you their names. Alignment moves eyes and other landmarks to common positions; photometric normalisation reduces the effect of illumination. Feature extraction converts the face into numbers, and matching compares those numbers to a reference.",
        items: [
          "A phone camera may detect multiple faces for focusing, while a secure unlock system must verify a claimed identity. A face detector can make an error before recognition even begins. If the wrong region is cropped, a sophisticated matcher still receives poor input.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-32.png`,
        width: 1200,
        height: 320,
        alt: "Detection is not recognition — original educational schematic or chart.",
        caption: "Supplementary figure 5.1 • Detection is not recognition.",
      },
      {
        type: "text",
        heading: "5.2 Face detection with Viola–Jones",
        text: "Viola and Jones (2001) made real-time face detection practical with three ideas (Viola & Jones 2001):",
      },
      {
        type: "bullets",
        items: [
          "Haar-like features: simple patterns of adjacent light and dark rectangles. For example, the eye region is darker than the cheeks below it. A feature's value is the sum of pixels in the white rectangles minus the sum in the dark ones.",
          "Integral image: a table where each entry holds the sum of all pixels above and to the left. Any rectangle's sum then needs only four look-ups, however large it is.",
          "AdaBoost and the cascade: AdaBoost picks the few most useful features from over 180,000 possible ones in a 24 × 24 window. They are arranged in a cascade of stages; most non-face windows are rejected in the first stages, so the detector is fast.",
        ],
      },
      {
        type: "text",
        text: "The integral image is defined as:",
      },
      {
        type: "math",
        tex: "ii\\left(x,y\\right)=\\sum_{x'\\le x, y'\\le y} i\\left(x',y'\\right)",
        caption: "Equation (5.1)",
      },
      {
        type: "text",
        text: "and the sum over a rectangle with corners A (top-left outside), B, C and D (bottom-right) is D − B − C + A.",
      },
      {
        type: "text",
        text: "Worked example 5.1. Image [1 2 3; 4 5 6; 7 8 9].",
      },
      {
        type: "bullets",
        items: [
          "Integral image: first row 1, 3, 6; second row 5, 12, 21; third row 12, 27, 45.",
          "Check: the whole-image sum is the bottom-right entry, 45 = 1 + 2 + … + 9. Correct.",
          "Sum of the bottom-right 2 × 2 block (5, 6, 8, 9): D − B − C + A = 45 − 6 − 12 + 1 = 28 = 5 + 6 + 8 + 9. Correct.",
        ],
      },
      {
        type: "text",
        text: "Modern systems often use CNN-based detectors, which handle more pose and lighting variation, but Viola–Jones remains the classic teaching method and is built into MATLAB (vision.CascadeObjectDetector) and OpenCV.",
      },
      {
        type: "note",
        heading: "Explanation: How a detector searches a picture quickly",
        text: "A Haar-like feature compares brightness in adjoining rectangular regions. Imagine an eye region with four pixels totalling 80 and a cheek region totalling 180; cheek minus eye gives 100. Such a contrast can provide evidence of a face, but one rectangle is not enough. AdaBoost combines useful weak tests; a cascade checks easy tests first and spends more time on likely faces.",
        items: [
          "An integral image stores cumulative sums: each cell contains all values above and to its left, including itself. In the original 3 × 3 example, the central cumulative value is 1+2+4+5=12. To find the sum of the bottom-right block, take 45, subtract the top strip 6 and left strip 12, then add 1 back because it was subtracted twice. Result = 28. Four look-ups are sufficient once the integral image is built.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-33.png`,
        width: 1200,
        height: 400,
        alt: "How a detector searches a picture quickly — original educational schematic or chart.",
        caption: "Supplementary figure 5.2 • How a detector searches a picture quickly.",
      },
      {
        type: "text",
        heading: "5.3 Alignment",
        text: "Find the centres of the two eyes, (x_L, y_L) and (x_R, y_R). Rotate the image by the angle that makes the eyes level, scale so the distance between the eyes is fixed (for example, 60 pixels), then crop to a fixed size.",
      },
      {
        type: "math",
        tex: "\\theta =\\arctan\\left(\\frac{{y}_{R}-{y}_{L}}{{x}_{R}-{x}_{L}}\\right)",
        caption: "Equation (5.2)",
      },
      {
        type: "text",
        text: "Worked example 5.2. Eyes at (40, 50) and (100, 56). θ = arctan(6/60) ≈ 5.7°, so the image is rotated by −5.7°. The eye distance is √(60² + 6²) ≈ 60.3 pixels, so the scale factor to reach 60 pixels is about 0.995.",
      },
      {
        type: "note",
        heading: "Explanation: Straightening a tilted face with geometry",
        text: "Imagine rotating a crooked photograph so both eyes lie on the same horizontal line. Eye coordinates locate the centres in pixels. For the manual's points, horizontal difference = 100−40=60 and vertical difference = 56−50=6. A right triangle has slope 6/60=0.1. The inverse tangent (arctan) turns that slope into an angle, 5.71°. Rotate in the opposite direction, using the image library's coordinate convention.",
        items: [
          "Pythagoras gives the eye distance √(60²+6²)=60.30 pixels. Desired distance divided by observed distance is 60/60.30≈0.995; multiplying image dimensions by this factor shrinks them slightly. In a calculator, use degree mode for degrees. The system then crops the aligned face to a consistent size.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-34.png`,
        width: 1200,
        height: 365,
        alt: "Straightening a tilted face with geometry — original educational schematic or chart.",
        caption: "Supplementary figure 5.3 • Straightening a tilted face with geometry.",
      },
      {
        type: "text",
        heading: "5.4 Three generations of face features",
        text: "(a) Eigenfaces (PCA), 1991. Each aligned face image of, say, 64 × 64 pixels is flattened into a vector of 4,096 numbers. Principal component analysis (PCA) finds the main directions in which faces differ. These directions, displayed as images, look like ghostly faces and are called eigenfaces. The steps are:",
      },
      {
        type: "bullets",
        items: [
          "Collect training faces and flatten each into a vector.",
          "Compute the mean face and subtract it from every face.",
          "Find the eigenvectors of the covariance matrix and keep the top k (for example, 50). These are the eigenfaces.",
          "Represent any face by its k weights: how much of each eigenface it contains.",
          "Match by the distance between weight vectors.",
        ],
      },
      {
        type: "text",
        text: "Eigenfaces are simple and fast, but sensitive to lighting, pose and size (Wikipedia: Eigenface). Fisherfaces (LDA) improved on them by choosing directions that separate different people rather than just capturing variation.",
      },
      {
        type: "text",
        text: "(b) Hand-crafted texture features: LBP and HOG. A Local Binary Pattern compares each pixel with its 8 neighbours. A neighbour at least as bright as the centre gives bit 1, otherwise 0, and the 8 bits form a number from 0 to 255. The face is divided into a grid, an LBP histogram is computed in each cell, and the histograms are joined into one long feature vector. LBP is robust to lighting changes because it uses only comparisons, not absolute brightness. HOG (histogram of oriented gradients) instead counts edge directions in small cells.",
      },
      {
        type: "text",
        text: "Worked example 5.3 (LBP). Centre 50; neighbours (clockwise from top-left) 60, 40, 55, 30, 50, 70, 20, 45. Compare each with 50: 1, 0, 1, 0, 1, 1, 0, 0. Reading the first neighbour as bit 0 (value 1), the code is 1 + 4 + 16 + 32 = 53.",
      },
      {
        type: "text",
        text: "(c) Deep learning embeddings, 2014 onward. A convolutional neural network (CNN) is trained on millions of labelled faces to map each face to a short vector, an embedding (for example, 128 or 512 numbers), such that faces of the same person are close together and different people are far apart. DeepFace reached 97.35% and FaceNet 99.63% accuracy on the Labeled Faces in the Wild benchmark (Schroff et al. 2015). Matching uses cosine similarity:",
      },
      {
        type: "math",
        tex: "\\cos \\left(a,b\\right)=\\frac{a\\cdot b}{\\parallel a\\parallel \\,\\parallel b\\parallel }",
        caption: "Equation (5.3)",
      },
      {
        type: "text",
        text: "Worked example 5.4. Toy 3-number embeddings: enrolled a = (0.6, 0.8, 0.0); probe b = (0.5, 0.8, 0.3). a·b = 0.30 + 0.64 + 0 = 0.94. ‖a‖ = 1.0; ‖b‖ = √(0.25 + 0.64 + 0.09) = √0.98 ≈ 0.99. cos ≈ 0.94 ÷ 0.99 ≈ 0.95. At a threshold of 0.7 this is a match. A different person c = (−0.2, 0.3, 0.9) gives a·c = −0.12 + 0.24 + 0 = 0.12, ‖c‖ ≈ 0.97, cos ≈ 0.12: no match.",
      },
      {
        type: "text",
        text: "NIST reported that face recognition failure rates improved about twentyfold between 2014 and 2018, largely due to deep learning (Raji & Fried 2021).",
      },
      {
        type: "note",
        heading: "Explanation: Three ways to describe a face as numbers",
        text: "PCA (principal component analysis) compresses a large list of pixel values by finding directions of greatest variation across training faces. Think of describing a picture using a few reusable patterns and their weights. An eigenface is one such learned direction displayed as an image; it is not the portrait of a particular person. LDA seeks directions that help separate classes. HOG counts local edge directions, while LBP compares neighbour brightness.",
        items: [
          "For LBP, assign 1 if a neighbour is at least as bright as the centre and 0 otherwise. Starting at bit 0, the weights are 1,2,4,8,16,32,64,128. The manual's 1,0,1,0,1,1,0,0 becomes 1+4+16+32=53. Repeating this over the face and counting codes creates histograms. A uniform brightness shift often leaves comparisons unchanged, though clipping, shadows and noise may change them.",
          "A CNN (convolutional neural network) learns useful features from labelled data. Its embedding is a vector such as (0.6,0.8,0); it is not a human-readable list of nose sizes. Cosine similarity is the dot product divided by the product of the two vector lengths. Dot product means multiply corresponding entries and add; length is the square root of the sum of squared entries. For a=(1,1), b=(2,2), dot=4, lengths √2 and √8; cosine=1. For c=(1,−1), dot=0 and cosine=0. High cosine means similar direction, not proof of identity. Benchmark accuracy is not a guarantee under new conditions.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-35.png`,
        width: 1200,
        height: 350,
        alt: "Three ways to describe a face as numbers — original educational schematic or chart.",
        caption: "Supplementary figure 5.4 • Three ways to describe a face as numbers.",
      },
      {
        type: "bullets",
        heading: "5.5 2D, 3D and infrared faces",
        items: [
          "2D face: ordinary photographs. Cheap and universal, but vulnerable to printed photos and screen replays.",
          "3D face: a depth map from structured light or time-of-flight sensors. Apple's Face ID projects about 30,000 infrared dots and claims a 1 in 1,000,000 false match chance for a random person, with higher risk for twins, siblings and children under 13 (Wikipedia: Face ID). Depth makes flat-photo attacks fail.",
          "Near-infrared face: less affected by room lighting; used in phones and border gates.",
        ],
      },
      {
        type: "note",
        heading: "Explanation: Flat images, depth and invisible light",
        text: "A 2D camera records brightness and colour across a flat grid. A depth sensor also measures or estimates how far different parts of the scene are from it. The nose is usually closer to the camera than the sides of the face, whereas a flat photograph has little corresponding depth variation. A 3D system can use that extra evidence, but depth alone cannot guarantee security against all attacks.",
        items: [
          "Infrared capture uses light outside human visible vision, which can reduce dependence on ordinary room lighting. NIR intensity and depth are different measurements; not every infrared camera produces a depth map. A system's advertised random false-match probability is not its targeted attack success rate.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-36.png`,
        width: 1200,
        height: 350,
        alt: "Flat images, depth and invisible light — original educational schematic or chart.",
        caption: "Supplementary figure 5.5 • Flat images, depth and invisible light.",
      },
      {
        type: "note",
        heading: "Validation note: Face ID and depth claims",
        text: "Apple describes a random-person unlock probability below one in a million with one enrolled appearance, with higher risk for similar siblings, twins and children under 13. This is a manufacturer claim under specified conditions, not the universal FMR of all 3D systems. Depth information can help reject flat photographs but cannot guarantee rejection of all masks, digital injection or other attacks. [V4]",
      },
      {
        type: "table",
        headers: ["Challenge", "Why it causes errors", "Common remedy"],
        rows: [
          ["Pose", "Side views hide features", "Multi-view training, 3D models"],
          [
            "Illumination",
            "Shadows change appearance more than identity does",
            "Normalisation, NIR cameras, deep features",
          ],
          [
            "Expression",
            "Smiling and frowning change shape",
            "Train on varied expressions",
          ],
          ["Ageing", "Faces change over years", "Re-enrol periodically"],
          [
            "Occlusion",
            "Glasses, masks, scarves, caps",
            "Partial-face models; capture rules",
          ],
          [
            "Twins and look-alikes",
            "Very similar faces (inter-class similarity)",
            "Fuse with iris or fingerprint",
          ],
          [
            "Demographic bias",
            "Error rates differ by age, sex and skin tone in many algorithms",
            "Diverse training data; independent testing (NIST)",
          ],
          [
            "Spoofing",
            "Photos, videos, masks, deepfakes",
            "Liveness detection (Lecture 12)",
          ],
        ],
        heading: "5.6 Challenges in face recognition — Table 5.1: Challenges in face recognition",
      },
      {
        type: "text",
        text: "Nigerian note. Face capture is the fallback when fingerprints fail on INEC's BVAS, and face matching is now standard in bank and fintech onboarding (selfie compared with the NIN or BVN photo).",
      },
      {
        type: "note",
        heading: "Explanation: Why good systems still make mistakes",
        text: "Pose means the angle of the face. Illumination means lighting. Occlusion means something blocks part of the face. Ageing and expression change visible details; twins can have similar facial appearance. A model trained and evaluated under one set of conditions may perform differently in a poorly lit Nigerian lecture hall. These are reasons to measure error rates under local conditions, not to claim that one demographic group is inherently difficult to recognise.",
        items: [
          "For an attendance system, test both genuine students and non-matching pairs under several lighting conditions. Record missed detections separately from matching errors. Provide a manual review route and do not use a low score as automatic proof of misconduct.",
        ],
      },
      {
        type: "note",
        heading: "Validation note: Fairness and accuracy",
        text: "NIST FRTE reports that error rates can differ by demographic group, algorithm and image conditions. Inadequate lighting and camera positioning can increase false non-matches. Do not assume one accuracy value applies to all Nigerians or that one group is inherently harder to recognise. Measure performance on representative data and offer a fair alternative. [V5]",
      },
      {
        type: "bullets",
        heading: "Summary",
        items: [
          "The pipeline is detect → align → normalise → extract features → match.",
          "Viola–Jones uses Haar features, the integral image and a cascade for fast detection.",
          "Features evolved from eigenfaces (PCA) to texture descriptors (LBP, HOG) to deep embeddings compared by cosine similarity.",
          "Pose, lighting, ageing, occlusion, bias and spoofing remain the main challenges.",
        ],
      },
      {
        type: "bullets",
        heading: "Exercises for Lecture 5",
        items: [
          "List the five stages of the face recognition pipeline and state what each one does.",
          "(Calc) Compute the integral image of [2 1 0; 3 4 1; 0 2 5]. Use it to find the sum of the bottom-right 2 × 2 block with four look-ups, and check by direct addition.",
          "(Calc) Eyes are detected at (30, 40) and (90, 52). Find the rotation angle and the scale factor needed to make the eye distance 60 pixels.",
          "(Calc) Compute the LBP code for centre 100 with neighbours 90, 110, 100, 120, 80, 70, 130, 101.",
          "(Calc) Enrolled embedding a = (1, 0, 0, 1); probes b = (0.9, 0.1, 0, 0.8) and c = (0, 1, 1, 0). Compute cos(a, b) and cos(a, c). Which probe matches at a threshold of 0.8?",
          "Explain what an eigenface is and why eigenface recognition fails when lighting changes.",
          "Why is LBP more robust to lighting than raw pixel comparison?",
          "Explain why 3D face recognition defeats a printed-photo attack but a 2D system may not.",
          "Choose three challenges from 5.6 and explain how each would affect a face-based attendance system in a Nigerian lecture hall.",
          "(Lab) Use vision.CascadeObjectDetector (or OpenCV) on a group photo. Count correct detections, missed faces and false detections. How do pose and lighting affect the results?",
        ],
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────
  //  TOPIC 6 — EYES: IRIS AND RETINA RECOGNITION
  // ─────────────────────────────────────────────────────────────────
  {
    number: "6",
    title: "Eyes: iris and retina recognition",
    sections: [
      {
        type: "text",
        text: "The iris is the most accurate widely used biometric: its random texture is so distinctive that Daugman's method compares two eyes by simply counting disagreeing bits, and even identical twins' irises differ as much as strangers'.",
      },
      {
        type: "text",
        text: "Objectives. Students should be able to: describe the eye structures used in biometrics; explain iris capture in near-infrared light; describe the stages of Daugman's iris recognition method; compute rubber-sheet coordinates and a masked Hamming distance; explain rotation handling and threshold choice; and compare iris with retina recognition.",
      },
      {
        type: "bullets",
        heading: "6.1 The eye as a biometric",
        items: [
          "The iris is the coloured ring around the pupil. Its texture (furrows, crypts, rings, freckles) forms randomly during development and is stable after early childhood.",
          "The pupil is the dark opening in the centre; its size changes with light.",
          "The limbus is the outer boundary between the iris and the white of the eye (sclera).",
          "The retina is the light-sensitive layer at the back of the eye; its blood-vessel pattern is also distinctive.",
        ],
      },
      {
        type: "note",
        heading: "Explanation: Finding the iris, pupil and retina",
        text: "Look at an eye in a mirror: the pupil is the central dark opening; the iris is the coloured ring surrounding it; the sclera is the white region. The limbus is the border where iris meets sclera. The retina is an internal light-sensitive layer at the back of the eye, not the visible coloured ring. Blood vessels in the retina form a different biometric pattern.",
        items: [
          "An iris scanner captures front-of-eye texture. A retina scanner maps internal vessels using specialised optics. A normal selfie cannot show the retina. The two eyes of one person can have very different iris textures, so the enrolled eye label matters.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-37.png`,
        width: 1200,
        height: 410,
        alt: "Finding the iris, pupil and retina — original educational schematic or chart.",
        caption: "Supplementary figure 6.1 • Finding the iris, pupil and retina.",
      },
      {
        type: "text",
        heading: "6.2 Capture",
        text: "Iris images are captured in near-infrared (NIR) light at 700–900 nm (Daugman 2004). NIR reveals the texture even in dark brown eyes, which look almost featureless in visible light, and it is invisible and comfortable for the user. Daugman recommends an iris radius of at least 70 pixels. The camera checks focus in real time and rejects blurred frames.",
      },
      {
        type: "note",
        heading: "Explanation: Why near-infrared capture helps",
        text: "Light has wavelengths measured in nanometres (nm); one nm is one billionth of a metre. Near-infrared sensors can make texture visible in dark irises where ordinary visible-light images may show little contrast. Sharp focus and enough pixels across the iris are essential because small texture details otherwise blend together.",
        items: [
          "A larger iris in pixels does not always mean a better image: movement, reflections and eyelids can still hide useful information. Use purpose-built, eye-safe equipment rather than improvised light sources. Focus and quality checks reject poor frames before matching.",
        ],
      },
      {
        type: "bullets",
        heading: "6.3 Daugman's iris recognition method",
        items: [
          "Segmentation (localisation): find the inner (pupil) and outer (limbus) boundaries, and mask out eyelids, eyelashes and reflections. Images with too little visible iris are rejected.",
          "Normalisation: unwrap the ring-shaped iris into a fixed-size rectangle (the \"rubber sheet\" model).",
          "Encoding: filter the rectangle with 2-D Gabor wavelets and keep only the phase of each response, quantised to 2 bits. The result is the IrisCode: 2,048 bits, plus 2,048 mask bits marking which bits are valid.",
          "Matching: compare two IrisCodes by the fractional Hamming distance.",
        ],
      },
      {
        type: "note",
        heading: "Explanation: The four stages of Daugman's method",
        text: "The iris is like a patterned ring around a moving opening. First locate the ring and mark unreliable regions. Next unwrap it into a rectangle with a fixed number of rows and columns. Gabor filters then respond to local texture; phase describes the position of a wave within its cycle, and amplitude describes its strength. Quantising phase into two bits provides a compact description. Finally compare corresponding valid bits.",
        items: [
          "A mask is an additional binary grid: 1 means usable, 0 means ignored. A masked bit is not evidence for or against a match. The standard illustrative code in the manual contains 2,048 bits; the matching code and mask together are 4,096 bits, or 512 bytes before any other record metadata.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-38.png`,
        width: 1200,
        height: 320,
        alt: "The four stages of Daugman's method — original educational schematic or chart.",
        caption: "Supplementary figure 6.3 • The four stages of Daugman's method.",
      },
      {
        type: "text",
        heading: "6.4 Segmentation",
        text: "Two classic methods find the circular boundaries:",
      },
      {
        type: "bullets",
        items: [
          "Daugman's integro-differential operator acts as a circular edge detector. For each candidate centre and radius, it averages the brightness around the circle and looks for the radius where that average changes most sharply. The pupil boundary (dark to grey) and the limbus (grey to white) each give a sharp peak.",
          "Circular Hough transform: first find edges (for example, with Canny); then every edge pixel \"votes\" for all circles (a, b, r) that could pass through it, satisfying (x − a)² + (y − b)² = r². The circle with the most votes wins. Wildes and Masek's open-source implementation used this approach; MATLAB's imfindcircles is based on it.",
        ],
      },
      {
        type: "text",
        text: "Eyelids are fitted with curves (arcs or splines), and eyelashes and bright reflections are found by thresholding. All of these become 0s in the mask.",
      },
      {
        type: "note",
        heading: "Explanation: Finding the circles and excluding obstructions",
        text: "Segmentation is like cutting the iris ring out of a photograph. The pupil and limbus often create changes in brightness. Daugman's circular edge operator searches possible circles for the strongest change in average brightness as radius varies. The Hough transform instead uses edge points to vote for likely circle parameters.",
        items: [
          "In (x−a)²+(y−b)²=r², (a,b) is the centre, (x,y) a point on the circle and r the radius. For centre (10,10) and radius 5, point (13,14) lies on the circle because 3²+4²=25=5². Eyelids and reflections are masked; the system should reject a sample if too little reliable iris remains.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-39.png`,
        width: 1200,
        height: 360,
        alt: "Finding the circles and excluding obstructions — original educational schematic or chart.",
        caption: "Supplementary figure 6.4 • Finding the circles and excluding obstructions.",
      },
      {
        type: "text",
        heading: "6.5 Normalisation: the rubber sheet model",
        text: "The pupil grows and shrinks with light, which stretches the iris. Daugman's model maps every iris point to polar coordinates (r, θ), where θ goes round the eye (0 to 360°) and r goes from 0 at the pupil edge to 1 at the limbus, whatever the pupil size:",
      },
      {
        type: "math",
        tex: "x\\left(r,\\theta \\right)=\\left(1-r\\right)\\,{x}_{p}\\left(\\theta \\right)+r\\,{x}_{s}\\left(\\theta \\right), y\\left(r,\\theta \\right)=\\left(1-r\\right)\\,{y}_{p}\\left(\\theta \\right)+r\\,{y}_{s}\\left(\\theta \\right)",
        caption: "Equation (6.1)",
      },
      {
        type: "text",
        text: "Here (x_p, y_p) is the point on the pupil boundary and (x_s, y_s) the point on the limbus at angle θ.",
      },
      {
        type: "text",
        text: "Worked example 6.1. Pupil and iris share the centre (100, 100). Pupil radius 30 px, iris radius 90 px. At θ = 0°, the pupil point is (130, 100) and the limbus point is (190, 100). For r = 0.5: x = 0.5 × 130 + 0.5 × 190 = 160, y = 100. If the pupil dilates to 45 px, the pupil point becomes (145, 100) and r = 0.5 maps to x = 167.5: a different pixel, but the same position relative to the iris. That is why the model cancels pupil dilation.",
      },
      {
        type: "text",
        text: "The unwrapped iris is sampled into a fixed grid (a rectangle of rows for r and columns for θ). Because the iris is unwrapped around a circle, a tilted head becomes a simple circular shift of the columns.",
      },
      {
        type: "note",
        heading: "Explanation: Unwrapping the ring like a label",
        text: "Imagine cutting a paper ring at one angle and flattening it into a strip. The horizontal position θ tells how far around the ring you are; the vertical position r tells how far from the inner to the outer boundary you are. Here r is a fraction between 0 and 1, not a radius measured in pixels.",
        items: [
          "For each angle, interpolate between pupil point P and outer point S: x=(1−r)xₚ+rxₛ, y=(1−r)yₚ+ryₛ. If xₚ=130 and xₛ=190, r=0.25 gives 0.75×130+0.25×190=145. At r=0 the point is the inner boundary; at r=1 it is the outer boundary. This relative-coordinate mapping makes different pupil sizes easier to compare, although real deformation is not perfectly removed.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-40.png`,
        width: 1200,
        height: 390,
        alt: "Unwrapping the ring like a label — original educational schematic or chart.",
        caption: "Supplementary figure 6.5 • Unwrapping the ring like a label.",
      },
      {
        type: "text",
        heading: "6.6 Matching with the Hamming distance",
        text: "The fractional Hamming distance (HD) counts the bits that disagree, using only bits valid in both masks:",
      },
      {
        type: "math",
        tex: "HD=\\frac{\\parallel \\left(\\text{codeA}\\oplus \\text{codeB}\\right)\\cap \\text{maskA}\\cap \\text{maskB}\\parallel }{\\parallel \\text{maskA}\\cap \\text{maskB}\\parallel }",
        caption: "Equation (6.2)",
      },
      {
        type: "text",
        text: "The symbol ⊕ is exclusive OR (XOR): 1 where the bits differ. HD = 0 means identical codes; HD ≈ 0.5 means the codes agree only by chance, as with two different eyes.",
      },
      {
        type: "text",
        text: "Worked example 6.2 (8 bits). codeA = 1 0 1 1 0 0 1 0; codeB = 1 0 0 1 1 0 1 0. Combined mask = 1 1 1 1 1 1 1 0 (the last bit is hidden by an eyelash).",
      },
      {
        type: "bullets",
        items: [
          "XOR = 0 0 1 0 1 0 0 0.",
          "Valid bits = 7. Disagreeing valid bits = 2.",
          "HD = 2 ÷ 7 ≈ 0.29.",
        ],
      },
      {
        type: "text",
        text: "Handling rotation. The matcher compares the codes at several circular shifts (for example, −8 to +8 positions) and keeps the smallest HD, which corresponds to the best alignment.",
      },
      {
        type: "text",
        text: "Worked example 6.3. codeA = 1 1 0 0 1 0; codeB = 0 1 1 0 0 1 (all bits valid). Unshifted, the XOR is 1 0 1 0 1 1, so HD = 4/6 ≈ 0.67. Shift codeB one place left to get 1 1 0 0 1 0: XOR = 0 0 0 0 0 0, HD = 0. The minimum HD is 0, so the eyes match after correcting a small head tilt.",
      },
      {
        type: "note",
        heading: "Explanation: Matching binary codes by counting differences",
        text: "XOR means exclusive OR: 0 XOR 0=0; 1 XOR 1=0; 0 XOR 1=1; 1 XOR 0=1. Compare the two codes bit by bit, then ignore positions where either mask is zero. Fractional Hamming distance = number of differing valid bits / number of valid bits. In the original eight-bit example, positions 3 and 5 differ and position 8 is masked; HD=2/7≈0.286. A smaller distance is better.",
        items: [
          "If all positions are masked, no valid distance can be computed; request a better sample. For rotation, compare several circular shifts and take the minimum distance. A circular shift moves a bit falling off one end to the other end. At threshold 0.33, HD=0.29 passes; at 0.27 it fails. These thresholds are illustrative rather than universal.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-41.png`,
        width: 1200,
        height: 390,
        alt: "Matching binary codes by counting differences — original educational schematic or chart.",
        caption: "Supplementary figure 6.6 • Matching binary codes by counting differences.",
      },
      {
        type: "text",
        heading: "6.7 Why the iris is so reliable: key numbers",
        text: "From Daugman's analysis of millions of comparisons (Daugman 2004):",
      },
      {
        type: "table",
        headers: ["Fact", "Value"],
        rows: [
          ["IrisCode size", "2,048 bits + 2,048 mask bits (256 + 256 bytes)"],
          ["HD between different eyes", "Clusters tightly around 0.5"],
          [
            "Decision threshold",
            "About 0.33 for verification; tightened (to about 0.27) for searches of a million-record database",
          ],
          ["Theoretical false match at HD 0.33", "About 1 in 4 million"],
          [
            "Identical twins / left vs right eye",
            "As different as unrelated eyes (mean HD ≈ 0.5)",
          ],
          ["Speed", "About 1 million comparisons in 1.7 s (2 GHz server, 2004)"],
        ],
        heading: "Table 6.1: Key numbers in Daugman's iris recognition",
      },
      {
        type: "text",
        text: "The tighter threshold for large databases is the 1:N problem from Lecture 11: the more comparisons, the more chance of a false match.",
      },
      {
        type: "note",
        heading: "Explanation: Interpreting accuracy and large numbers",
        text: "One bit is one binary digit; eight bits make one byte, so 2,048 bits / 8 = 256 bytes. Unrelated iris codes often disagree on about half of comparable bits. This is a population pattern, not a rule that every different-eye comparison must have exactly 0.5 distance.",
        items: [
          "A theoretical false-match rate of one in four million equals 0.00000025 as a fraction, or 0.000025%. Testing against many records gives many opportunities for false matches. A stricter distance threshold reduces this risk at the expense of more false non-matches. The manual's speed and thresholds are historical reported examples; performance varies by implementation and dataset.",
        ],
      },
      {
        type: "note",
        heading: "Validation note: Iris accuracy and operating conditions",
        text: "Historical IrisCode results depend on the algorithm, mask, matching protocol, database and threshold. A low Hamming distance is evidence of similarity, not certainty of identity. The rubber sheet model compensates for dilation approximately; segmentation errors and non-linear deformation can still affect matching.",
      },
      {
        type: "text",
        heading: "6.8 Retina recognition",
        text: "Retina systems shine a low-intensity infrared beam through the pupil and map the blood vessels at the back of the eye. The pattern is highly distinctive and very hard to fake because it is internal. However, the user must place the eye close to an eyepiece and keep still, which is uncomfortable, and the retina can reveal medical conditions such as diabetes or high blood pressure, raising privacy concerns. Retina scanning is therefore limited to a few high-security sites.",
      },
      {
        type: "note",
        heading: "Explanation: How retinal recognition differs from iris capture",
        text: "The retina is inside the eye, where light is detected. A retinal scanner needs alignment with the pupil to observe the internal vessel map. It is not the same as photographing the coloured iris. Think of comparing the pattern printed on the front of a window with viewing a branching network behind the window.",
        items: [
          "Because capture is more demanding, it can be less acceptable to users. Retinal images may reveal information unrelated to identity, so collect only what is necessary for the purpose and protect it. This is an explanation of the technology, not a recommendation to attempt retinal scanning at home.",
        ],
      },
      {
        type: "table",
        headers: ["", "Iris", "Retina"],
        rows: [
          [
            "What is captured",
            "Front-of-eye texture, NIR camera",
            "Back-of-eye blood vessels, IR beam",
          ],
          [
            "Distance",
            "Up to about 1 m in modern systems",
            "A few centimetres, eye to eyepiece",
          ],
          ["Accuracy", "Very high", "Very high"],
          ["Acceptability", "Medium", "Low"],
          ["Spoof resistance", "High (with liveness checks)", "Very high"],
          [
            "Typical use",
            "National ID (India's Aadhaar), border control, refugee registration",
            "Military and nuclear facilities",
          ],
        ],
        heading: "6.9 Iris versus retina — Table 6.2: Iris versus retina recognition",
      },
      {
        type: "note",
        heading: "Explanation: Choosing between two eye biometrics",
        text: "An airport gate may prefer iris capture because it can collect useful texture with less close contact than a retina scanner. A special high-security facility may be willing to use a slower, more demanding process if it is justified. Neither option removes the need for identity proofing, secure storage or fallback routes.",
        items: [
          "Remember the exam distinction: iris = front ring texture; retina = internal vessel pattern. Compare the capture distance, convenience, privacy and measured error rates rather than merely saying that one is more secure.",
        ],
      },
      {
        type: "bullets",
        heading: "Summary",
        items: [
          "Iris images are captured in NIR; the pupil and limbus are located, the iris is unwrapped by the rubber sheet model, encoded as 2,048 phase bits, and compared by Hamming distance.",
          "Masks exclude eyelids, lashes and reflections; circular shifts correct head tilt.",
          "Different eyes give HD ≈ 0.5; the decision threshold is about 0.33, lower for large databases.",
          "Retina recognition is very secure but intrusive.",
        ],
      },
      {
        type: "bullets",
        heading: "Exercises for Lecture 6",
        items: [
          "Why are iris images captured in near-infrared rather than visible light?",
          "Name and describe the four stages of Daugman's method.",
          "(Calc) Pupil radius 25 px and iris radius 75 px, common centre (120, 80). Find (x, y) for r = 0.4 at θ = 0°, and again at θ = 90° (taking y as increasing downwards).",
          "(Calc) Compute the HD between 1100 1010 and 1000 1110 with all mask bits valid. Then recompute with the first two bits masked out.",
          "(Calc) codeA = 1 0 0 1 1 0 and codeB = 0 1 0 0 1 1 (all bits valid). Find the HD at shifts of 0, +1 and −1. What is the matcher's final HD? Would it accept at 0.33?",
          "Why does the IrisCode store only Gabor phase, not amplitude? (Hint: what does lighting change?)",
          "Explain why the decision threshold must be lower for a 1:N search over a million irises than for 1:1 verification.",
          "Give two reasons retina recognition is rarely used outside high-security sites.",
          "(Lab) Using CASIA-Iris images, locate the pupil and limbus with imfindcircles, unwrap the iris to a 20 × 240 rectangle with the rubber sheet formula, and display it.",
        ],
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────
  //  TOPIC 7 — SPEECH (VOICE) AND OTHER BIOMETRICS
  // ─────────────────────────────────────────────────────────────────
  {
    number: "7",
    title: "Speech (voice) and other biometrics",
    sections: [
      {
        type: "text",
        text: "Voice is the only biometric that works naturally over a telephone, which makes it valuable for call centres and mobile banking; it and the other behavioural traits (signature, gait, keystroke) are cheap to capture but vary with mood, health and environment.",
      },
      {
        type: "text",
        text: "Objectives. Students should be able to: distinguish speaker recognition from speech recognition; describe text-dependent and text-independent systems; explain how MFCC features are computed; outline GMM, i-vector and x-vector approaches; describe voice spoofing threats; and explain signature, gait, keystroke, ear and DNA biometrics.",
      },
      {
        type: "bullets",
        heading: "7.1 Speaker recognition basics",
        items: [
          "Speech recognition answers \"What was said?\" Speaker recognition answers \"Who said it?\" This lecture is about the second.",
          "Speaker verification (1:1): \"Is this the account holder?\" Speaker identification (1:N): \"Which enrolled speaker is this?\"",
          "Text-dependent systems use a fixed phrase (\"My voice is my password\"). They are simpler and more accurate but easier to replay. Text-independent systems accept any speech; they are harder but can work silently in the background of a call. Text-prompted systems ask for random digits or words, which defeats simple recordings.",
          "Voice combines physical traits (the size and shape of the vocal tract, larynx and nasal cavities) with learned habits (accent, rhythm, pitch patterns).",
        ],
      },
      {
        type: "note",
        heading: "Explanation: Who spoke versus what was said",
        text: "Imagine two students both say “Good morning.” Speech recognition converts those words into text; speaker recognition estimates which speaker produced the sound. Verification checks a claimed account holder; identification searches for a speaker among enrolled references. A fixed phrase is text-dependent, arbitrary speech is text-independent, and a newly requested phrase is text-prompted.",
        items: [
          "The voice is a mixed biometric: the vocal tract shapes sound, and learned accent and rhythm also affect it. A new phrase can help detect simple replay but is not enough to prove a speaker is real. Speaker recognition is evidence, not a transcription of identity.",
        ],
      },
      {
        type: "text",
        heading: "7.2 From sound to MFCC features",
        text: "Mel-frequency cepstral coefficients (MFCCs) are the classic speech features. They summarise the shape of the vocal tract in about 13 numbers per frame. Building on Lecture 2:",
      },
      {
        type: "bullets",
        items: [
          "Pre-emphasise, frame (20–30 ms, every 10 ms) and window each frame.",
          "Compute the power spectrum with the FFT.",
          "Pass the spectrum through a bank of triangular filters spaced on the Mel scale, which mimics human hearing: equally spaced at low frequencies and further apart at high ones.",
          "Take the logarithm of each filter's energy (hearing is roughly logarithmic in loudness).",
          "Apply the discrete cosine transform (DCT) and keep the first 12–13 coefficients.",
          "Often add delta and delta-delta coefficients, which describe how the features change over time.",
        ],
      },
      {
        type: "text",
        text: "The Mel scale converts frequency f in hertz to perceived pitch m:",
      },
      {
        type: "math",
        tex: "m=2595\\,{\\log }_{10}\\left(1+\\frac{f}{700}\\right)",
        caption: "Equation (7.1)",
      },
      {
        type: "text",
        text: "Worked example 7.1. f = 1000 Hz: m = 2595 × log₁₀(1 + 1000/700) = 2595 × log₁₀(2.4286) ≈ 2595 × 0.3853 ≈ 1000 mel. f = 4000 Hz: m = 2595 × log₁₀(6.714) ≈ 2595 × 0.827 ≈ 2146 mel. Going from 1 kHz to 4 kHz (four times the frequency) only roughly doubles the Mel value, which is why higher filters are spread more widely.",
      },
      {
        type: "note",
        heading: "Explanation: From a waveform to a compact voice feature",
        text: "A microphone turns changing air pressure into a sequence of samples. A short frame is like a tiny sound clip; the FFT estimates the frequencies inside it. The Mel filter bank groups neighbouring frequencies into bands, with finer spacing at low frequencies. Each band produces an energy value. Taking logarithms compresses the wide range of energies. The DCT then combines these values into a compact set of coefficients; delta features describe changes between frames.",
        items: [
          "The Mel equation is m=2595 log₁₀(1+f/700). A logarithm answers “10 raised to what power gives this number?” For f=700 Hz, 1+700/700=2, log₁₀2≈0.3010, and m≈781. Use the LOG key (base 10), not LN. The resulting mel value is a transformed scale, not a new physical frequency. MFCCs summarise spectral shape and do not uniquely reveal the words or identity.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-42.png`,
        width: 1200,
        height: 320,
        alt: "From a waveform to a compact voice feature — original educational schematic or chart.",
        caption: "Supplementary figure 7.2 • From a waveform to a compact voice feature.",
      },
      {
        type: "table",
        headers: ["Generation", "Idea", "Matching"],
        rows: [
          [
            "GMM-UBM (1990s–2000s)",
            "A Gaussian mixture model (GMM) of everyone's speech, the universal background model (UBM), is adapted to each speaker's enrolment speech",
            "Log-likelihood ratio: does the test speech fit the speaker model better than the UBM?",
          ],
          [
            "i-vectors + PLDA (2010s)",
            "Each recording is compressed into one fixed-length \"identity vector\"",
            "PLDA or cosine scoring between i-vectors",
          ],
          [
            "x-vectors / deep embeddings (2018 onward)",
            "A deep neural network maps speech to an embedding, like face embeddings in Lecture 5",
            "Cosine or PLDA scoring",
          ],
        ],
        heading: "7.3 Speaker models: three generations — Table 7.1: Three generations of speaker models",
      },
      {
        type: "text",
        text: "Source: arXiv 1804.10080; Jain et al. 2004. The overall trend matches face recognition: hand-designed models gave way to deep embeddings compared by a simple similarity score and a threshold.",
      },
      {
        type: "note",
        heading: "Explanation: From statistical models to learned embeddings",
        text: "A GMM (Gaussian mixture model) represents the range of a speaker's features as a mixture of bell-shaped distributions. UBM means universal background model, a general speech model against which speaker-specific evidence is compared. An i-vector compresses session and speaker variation into a short vector; PLDA is a statistical scoring approach that models within- and between-speaker variation. An x-vector is an embedding learned by a neural network.",
        items: [
          "Each approach converts variable-length speech into comparable evidence. A good speaker model should tolerate normal variation while distinguishing different speakers. Training and evaluation should use disjoint speakers where the experimental protocol calls for it, so results do not merely reflect memorisation.",
        ],
      },
      {
        type: "table",
        headers: ["Problem", "Effect"],
        rows: [
          ["Background noise", "Generators, traffic and market noise corrupt features"],
          [
            "Channel mismatch",
            "Enrolling on a smartphone and verifying over a GSM call changes the spectrum",
          ],
          [
            "Health and emotion",
            "Colds, sore throats, stress and tiredness change the voice",
          ],
          ["Ageing", "Voices change over years"],
          [
            "Replay attack",
            "A recording of the user's passphrase is played to the system",
          ],
          [
            "Speech synthesis and voice conversion",
            "AI tools generate convincing speech in the victim's voice from a short sample",
          ],
        ],
        heading: "7.4 Problems specific to voice — Table 7.2: Problems specific to voice biometrics",
      },
      {
        type: "text",
        text: "Defences include text-prompted phrases, liveness checks and dedicated spoof detectors. The ASVspoof challenge series provides public benchmarks for detecting replayed and synthetic speech. Because voice deepfakes are now cheap, voice alone should not authorise high-value banking transactions.",
      },
      {
        type: "note",
        heading: "Explanation: Why a voice changes from one call to another",
        text: "Record a sentence in a quiet room, then compare it with a recording made beside a running fan. The words are the same, but unwanted sounds and the microphone's frequency response change the signal. A telephone codec can also remove parts of the spectrum. A cold may temporarily change the speaker's voice; these can raise false rejections.",
        items: [
          "For banking, combine speaker evidence with another authentication factor and evaluate on realistic call channels. A recording or synthetic voice may look convincing to a weak system; anti-spoofing tests and secure capture are needed. Do not infer deception merely from a poor voice match.",
        ],
      },
      {
        type: "note",
        heading: "Validation note: Current authentication guidance for voice",
        text: "Speaker recognition remains a legitimate research and teaching topic. However, NIST SP 800-63B-4 section 3.2.3 does not allow voice-based biometric comparison for authentication covered by that publication. This does not prohibit every use of speaker recognition worldwide. Use voice labs to study signals and classification, not as the sole safeguard for banking or access. [V1]",
      },
      {
        type: "bullets",
        heading: "7.5 Signature recognition",
        items: [
          "Offline (static): a scanned image of a signature on paper; only shape is available.",
          "Online (dynamic): captured on a tablet or pad; records x, y position, pressure, pen angle, speed and pen-up time over time.",
        ],
      },
      {
        type: "text",
        text: "Dynamic features are much harder for a forger to copy, because copying the shape slowly produces the wrong speed and pressure profile (IIT Kanpur). Online signatures are compared with dynamic time warping (DTW), which stretches and compresses two time sequences to line them up before measuring their difference. Signatures are widely accepted socially and legally (bank mandates, cheques), but a person's signature varies from day to day.",
      },
      {
        type: "note",
        heading: "Explanation: A signature is more than its final shape",
        text: "On paper, a scanner sees only the final ink pattern. A digital pen can also record the path over time, pen lifts, pressure and speed. Two similar shapes may have very different timing profiles. Dynamic time warping (DTW) aligns two time sequences when one person writes the same shape faster than another.",
        items: [
          "For example, one sequence of pen positions is A,B,C and another is A,B,B,C. DTW can align the repeated B positions with the first B, instead of treating all later positions as mismatches. This is a simplified illustration; actual DTW finds a low-cost allowed alignment between numeric sequences. It does not make signature recognition infallible.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-43.png`,
        width: 1200,
        height: 380,
        alt: "A signature is more than its final shape — original educational schematic or chart.",
        caption: "Supplementary figure 7.5 • A signature is more than its final shape.",
      },
      {
        type: "text",
        heading: "7.6 Gait recognition",
        text: "Gait is the way a person walks. It can be captured at a distance by CCTV without cooperation, which suits surveillance. A common feature is the Gait Energy Image: the average of the person's silhouettes over one walking cycle (arXiv 1903.10744). Clothing, footwear, carrying a bag, injury, walking surface and camera angle all change gait, so accuracy is moderate. Phone accelerometers can also record gait for continuous authentication.",
      },
      {
        type: "note",
        heading: "Explanation: Recognising walking patterns",
        text: "A silhouette is the outline of a person's body in an image. A walking cycle includes repeated leg and arm positions. Averaging silhouettes over a cycle gives a Gait Energy Image: areas occupied consistently are brighter, and moving areas appear less bright. A camera can gather this information at a distance; an accelerometer instead measures changing acceleration.",
        items: [
          "Carrying a bag or having a temporary injury may change the walking pattern. Gait can provide a clue, but a surveillance match is not sufficient evidence of identity. Consider consent, proportionality and accuracy before using remote recognition.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-44.png`,
        width: 1200,
        height: 350,
        alt: "Recognising walking patterns — original educational schematic or chart.",
        caption: "Supplementary figure 7.6 • Recognising walking patterns.",
      },
      {
        type: "text",
        heading: "7.7 Keystroke dynamics",
        text: "Keystroke dynamics measures typing rhythm:",
      },
      {
        type: "bullets",
        items: [
          "Dwell time: how long each key is held down.",
          "Flight time: the gap between releasing one key and pressing the next.",
        ],
      },
      {
        type: "text",
        text: "It needs no extra hardware and can run continuously in the background. Matching uses a distance between the timing vectors (arXiv 2303.04605).",
      },
      {
        type: "text",
        text: "Worked example 7.2. A user's enrolled template for typing a password is the timing vector (100, 80, 120, 90) milliseconds. Two login attempts give (110, 70, 125, 95) and (60, 150, 70, 160). Using the Manhattan distance (sum of absolute differences):",
      },
      {
        type: "bullets",
        items: [
          "Attempt 1: |10| + |−10| + |5| + |5| = 30 ms.",
          "Attempt 2: |−40| + |70| + |−50| + |70| = 230 ms.",
        ],
      },
      {
        type: "text",
        text: "With a threshold of 60 ms, attempt 1 is accepted and attempt 2 is rejected, even if both typed the correct password.",
      },
      {
        type: "note",
        heading: "Explanation: Measuring how someone types",
        text: "Dwell time = release time − press time for the same key. Flight time in the manual = next press − previous release. For a key pressed at 100 ms and released at 180 ms, dwell is 80 ms; if the next key is pressed at 220 ms, flight is 40 ms. One second contains 1,000 ms. Overlapping key presses can make this release-to-press interval negative.",
        items: [
          "Manhattan distance adds the absolute differences between corresponding measurements. With template (80,40) and probe (90,35), distance=|90−80|+|35−40|=10+5=15 ms. If the distance threshold is 20 ms, accept under that rule. Timing is influenced by keyboards, stress and practice; only use it as supporting evidence where appropriate.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-45.png`,
        width: 1200,
        height: 330,
        alt: "Measuring how someone types — original educational schematic or chart.",
        caption: "Supplementary figure 7.7 • Measuring how someone types.",
      },
      {
        type: "table",
        headers: ["Trait", "Notes"],
        rows: [
          [
            "Ear",
            "Shape is stable from childhood and can be photographed without contact; less distinctive than face alone; often hidden by hair or headwear",
          ],
          [
            "DNA",
            "The most distinctive trait (except for identical twins), but needs a laboratory and hours to days, so it is not real-time; a DNA sample also reveals health and family relationships, raising serious privacy issues; used in forensics and paternity testing",
          ],
          [
            "Facial thermogram",
            "Heat pattern of the face from an infrared camera; works in the dark",
          ],
          ["Odour", "Body scent; research stage only"],
          [
            "Soft biometrics",
            "Height, gender, approximate age, hair colour; cannot identify alone but can narrow a search or support a primary trait",
          ],
        ],
        heading: "7.8 Other biometrics in brief — Table 7.3: Other biometric traits in brief",
      },
      {
        type: "note",
        heading: "Explanation: Other traits and supporting clues",
        text: "An ear shape, facial heat pattern or DNA profile provides different evidence. DNA requires collection and laboratory processing, so a highly distinctive trait can still be unsuitable for a real-time login. Ordinary forensic DNA profiles generally do not distinguish identical twins. DNA also contains unusually sensitive information about people and their relatives.",
        items: [
          "Soft biometrics such as approximate height are not unique identifiers. They can support a search, but uncertain estimates should not exclude someone without a justified method. Distinctiveness is only one of the seven properties from Lecture 1; speed, privacy and acceptability also matter.",
        ],
      },
      {
        type: "bullets",
        heading: "Summary",
        items: [
          "Speaker recognition identifies who is speaking, using MFCC features and, today, deep embeddings.",
          "Noise, channel differences, health and AI voice cloning are the main threats to voice systems.",
          "Signature, gait and keystroke biometrics measure behaviour; they are cheap and convenient but less stable than physiological traits.",
          "DNA is the most distinctive trait but is slow and raises the most privacy concerns.",
        ],
      },
      {
        type: "bullets",
        heading: "Exercises for Lecture 7",
        items: [
          "Distinguish speech recognition from speaker recognition, and text-dependent from text-independent speaker verification. Give a Nigerian banking use for each type of speaker verification.",
          "List the steps for computing MFCCs and explain the purpose of the Mel filter bank.",
          "(Calc) Convert 300 Hz, 2000 Hz and 8000 Hz to the Mel scale.",
          "Why does a text-prompted system defeat a simple replay attack? Does it defeat AI voice cloning? Explain.",
          "Explain why enrolling on a smartphone microphone and verifying over a voice call can increase false rejections.",
          "Why is dynamic signature verification harder to forge than static verification?",
          "(Calc) A keystroke template is (90, 110, 70, 130, 100) ms. Attempts give (95, 100, 80, 125, 105) and (150, 60, 140, 70, 40). Compute the Manhattan distance for each. Which is accepted at a threshold of 50 ms?",
          "Give one advantage and one disadvantage of gait recognition for surveillance.",
          "Why is DNA unsuitable for real-time access control despite being highly distinctive?",
          "(Lab) Record ten people (with consent) saying the same phrase twice. Compute average MFCC vectors, then all same-speaker and different-speaker distances. Plot the two sets of distances as histograms. Do they overlap?",
        ],
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────
  //  TOPIC 8 — AUTOMATED BIOMETRIC IDENTIFICATION AND MULTIMODAL BIOMETRICS
  // ─────────────────────────────────────────────────────────────────
  {
    number: "8",
    title: "Automated biometric identification and multimodal biometrics",
    sections: [
      {
        type: "text",
        text: "Searching one sample against millions of records (1:N) is much harder than checking one claim (1:1), so national and police systems combine fast search strategies, several traits and human review to keep false matches under control.",
      },
      {
        type: "text",
        text: "Objectives. Students should be able to: describe an automated biometric identification system (ABIS/AFIS); explain binning, filtering and penetration rate; explain why false matches grow with database size; list the sources of evidence and levels of fusion in multibiometrics; normalise and fuse match scores; and compare serial and parallel multimodal designs.",
      },
      {
        type: "text",
        heading: "8.1 Automated identification systems",
        text: "An Automated Fingerprint Identification System (AFIS), or more generally an Automated Biometric Identification System (ABIS), stores millions of records and searches them automatically. Typical operations:",
      },
      {
        type: "table",
        headers: ["Search type", "Input", "Purpose", "Example"],
        rows: [
          [
            "Ten-print to ten-print",
            "All ten fingers of a person",
            "Detect duplicates; check criminal history",
            "NIMC de-duplication; police booking",
          ],
          [
            "Latent to ten-print",
            "A partial print from a crime scene",
            "Find suspects",
            "Forensic investigation",
          ],
          [
            "Face search",
            "A photo",
            "Generate investigative leads",
            "Police face search, reviewed by a human",
          ],
          [
            "Verification",
            "One sample + claimed ID",
            "Confirm identity",
            "BVN check at a bank",
          ],
        ],
        heading: "Table 8.1: Types of automated identification search",
      },
      {
        type: "text",
        text: "The FBI's Next Generation Identification (NGI) system is a large example. Its fact sheet for September 2026 lists about 88.6 million civil and 88.6 million criminal fingerprint records, plus face, iris and palm records, and it handled about 182,000 transactions a day. It returns a mobile fingerprint search in about 6 seconds, but a face search takes about 35 minutes because a trained examiner reviews the candidates (FBI NGI fact sheet).",
      },
      {
        type: "note",
        heading: "Explanation: Searching a database rather than checking a claim",
        text: "AFIS is the automated fingerprint search system; ABIS is the broader term when multiple biometric modalities are supported. Think of a library: verification checks the book at a known shelf number, while identification searches the catalogue for the book matching a description. The gallery is the stored collection and the probe is the new sample. A latent fingerprint is usually an incomplete or poor-quality mark; ten-print records contain more evidence from known fingers.",
        items: [
          "An identification search often returns a ranked candidate list rather than a certain identity. A human examiner may review the leading results in forensic or high-consequence settings. The operational figures in the original are dated examples, not a guarantee of today's speed or capacity.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-46.png`,
        width: 1200,
        height: 320,
        alt: "Searching a database rather than checking a claim — original educational schematic or chart.",
        caption: "Supplementary figure 8.1 • Searching a database rather than checking a claim.",
      },
      {
        type: "text",
        heading: "8.2 Why 1:N is hard",
        text: "In identification, each probe is compared with N enrolled templates, so false matches multiply. If each comparison has false match rate FMR, the chance of at least one false match in a search, the false positive identification rate (FPIR), is approximately:",
      },
      {
        type: "math",
        tex: "\\text{FPIR}=1-{\\left(1-\\text{FMR}\\right)}^{N}\\approx N\\times \\text{FMR} \\left(\\text{when }N\\times \\text{FMR is small}\\right)",
        caption: "Equation (8.1)",
      },
      {
        type: "text",
        text: "Worked example 8.1. A matcher with FMR = 0.0001 (1 in 10,000) works well for 1:1 verification. Searched against N = 1,000 records, FPIR ≈ 1,000 × 0.0001 = 0.1, so one search in ten produces a false hit. Against N = 1,000,000, N × FMR = 100: almost every search produces false hits, about 100 on average. National systems therefore need FMRs far smaller than 1 in a million, several fingers per person, and human adjudication of borderline cases.",
      },
      {
        type: "text",
        text: "Worked example 8.2 (airport watch list). Jain et al. give this example: 200,000 travellers a day are checked against 100 wanted people with FMR = 0.001% (10⁻⁵). Expected false alarms per day = 200,000 × 100 × 10⁻⁵ = 200 (Jain et al. 2004).",
      },
      {
        type: "note",
        heading: "Explanation: Why a tiny error rate matters at large scale",
        text: "Suppose each non-mated comparison has false-match probability p. In N independent comparisons, the chance of no false match is (1−p)ᴺ; subtract from 1 for the chance of at least one: FPIR = 1−(1−p)ᴺ under this simplified search model. The expected number of false matches is Np. These two quantities are different. Np approximates FPIR only when Np is much smaller than 1; a probability cannot exceed 100%.",
        items: [
          "With p=0.0001 and N=1,000, expected false matches=0.1 and probability of at least one=1−0.9999¹⁰⁰⁰≈9.52%. With N=1,000,000, the expected count is 100, but the probability is almost 100%, not 10,000%. The expected count does not require independence if marginal probabilities are equal; the exact probability formula does. Real search systems may use correlated templates, candidate filtering and thresholds, so measure FPIR directly.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-47.png`,
        width: 1441,
        height: 542,
        alt: "Why a tiny error rate matters at large scale — original educational schematic or chart.",
        caption: "Supplementary figure 8.2 • Why a tiny error rate matters at large scale.",
      },
      {
        type: "note",
        heading: "Validation note: Expected count is not search probability",
        text: "If N non-mated comparisons have the same FMR p, the expected number of false candidates is Np even without independence. If the comparisons are also independent, the probability of at least one false candidate is 1 − (1 − p)^N. For p = 0.0001 and N = 1,000, expected count = 0.1 and probability ≈ 9.5167%. For N = 1,000,000, expected count = 100, not 10,000% probability. The probability is near 100% in the independent model. Real gallery search needs direct FPIR testing. [V6]",
      },
      {
        type: "bullets",
        heading: "8.3 Speeding up large searches",
        items: [
          "Binning (classification): divide the database into groups, such as fingerprint pattern classes (arch, loop, whorl), and search only the probe's group.",
          "Filtering: use cheap features (sex, age range, soft biometrics) to discard unlikely candidates before full matching.",
          "Indexing: compute keys from the features so similar templates can be retrieved quickly, like an index in a book.",
          "Parallel hardware: split the database across many processors.",
        ],
      },
      {
        type: "text",
        text: "The penetration rate is the average fraction of the database actually searched. Lower is faster, but binning errors (placing a print in the wrong class) cause missed matches.",
      },
      {
        type: "text",
        text: "Worked example 8.3. A database holds 10 million records split into bins of 5% arches, 60% loops and 35% whorls (illustrative figures). If probes arrive in the same proportions, the expected penetration rate is 0.05² + 0.60² + 0.35² = 0.0025 + 0.36 + 0.1225 = 0.485, so on average about 48.5% of the database (4.85 million records) is searched instead of all 10 million.",
      },
      {
        type: "note",
        heading: "Explanation: Searching less without missing the right person",
        text: "Binning groups records by a feature, like sorting exercise books by class. Filtering removes unlikely records with inexpensive checks, indexing retrieves likely neighbours, and parallel processing divides work between processors. The penetration rate is the fraction searched, not the fraction correctly identified.",
        items: [
          "For two bins holding 20% and 80% of records, if 20% of probes select the first bin and 80% select the second, expected penetration=0.2×0.2+0.8×0.8=0.68, or 68%. For 1,000 records that is 680 comparisons on average. This assumes probes are assigned correctly and their bin proportions match the gallery. Incorrect bin assignment can discard the correct match before full comparison.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-48.png`,
        width: 1200,
        height: 255,
        alt: "Searching less without missing the right person — original educational schematic or chart.",
        caption: "Supplementary figure 8.3 • Searching less without missing the right person.",
      },
      {
        type: "text",
        heading: "8.4 Multibiometric systems",
        text: "A multibiometric system combines more than one source of biometric evidence (Singh, Singh & Ross 2019).",
      },
      {
        type: "table",
        headers: ["Source of evidence", "Meaning", "Example"],
        rows: [
          [
            "Multi-sensor",
            "One trait, several sensors",
            "Visible and infrared face cameras",
          ],
          [
            "Multi-algorithm",
            "One sample, several matchers",
            "Minutiae and texture matchers on one print",
          ],
          ["Multi-instance", "Several instances of one trait", "Ten fingers; both irises"],
          [
            "Multi-sample",
            "Several captures with one sensor",
            "Several video frames of a face",
          ],
          [
            "Multimodal",
            "Different traits",
            "Fingerprint + face (INEC BVAS); face + voice",
          ],
        ],
        heading: "Table 8.2: Sources of evidence in multibiometric systems",
      },
      {
        type: "text",
        text: "Benefits: better accuracy; fewer failures to enrol (someone without usable fingerprints can still use face); harder to spoof (the attacker must fake several traits); helps with twins and large databases. Costs: more sensors, longer capture, more storage and computation, and less convenience. The biggest gains come from combining traits whose errors are uncorrelated.",
      },
      {
        type: "note",
        heading: "Explanation: Combining evidence in five different ways",
        text: "The five categories differ by what changes: multi-sensor = different sensors observing one trait; multi-algorithm = different methods analysing one sample; multi-instance = several physical instances (e.g., two eyes); multi-sample = repeated captures of one instance; multimodal = different traits (e.g., face and fingerprint). A system can belong to more than one category.",
        items: [
          "Imagine two teachers marking an exam independently. Combining their evidence helps most if one catches mistakes the other misses. Likewise, fingerprint and iris may fail for different reasons, whereas two matchers using the same blurry image may both fail. Extra sensors cost money and may add collection burden. Fusion must be measured, not assumed to improve every error rate.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-49.png`,
        width: 1200,
        height: 342,
        alt: "Combining evidence in five different ways — original educational schematic or chart.",
        caption: "Supplementary figure 8.4 • Combining evidence in five different ways.",
      },
      {
        type: "text",
        heading: "8.5 Levels of fusion",
        text: "Fusion can happen at different points in the pipeline:",
      },
      {
        type: "table",
        headers: ["Level", "What is combined", "Notes"],
        rows: [
          [
            "Sensor",
            "Raw data",
            "Stitching several partial fingerprints into one larger image",
          ],
          [
            "Feature",
            "Feature vectors joined together",
            "Most information, but vectors may be incompatible and very long",
          ],
          [
            "Score",
            "Match scores",
            "The most common; works with commercial \"black box\" matchers",
          ],
          [
            "Rank",
            "Ranked candidate lists (identification)",
            "Borda count: add up each candidate's rank positions",
          ],
          [
            "Decision",
            "Final accept/reject decisions",
            "AND, OR or majority vote; simplest, least information",
          ],
        ],
        heading: "Table 8.3: Levels of fusion",
      },
      {
        type: "text",
        text: "Architectures. In a serial (cascade) design, a second trait is requested only if the first is inconclusive or fails, which saves time. INEC's BVAS works this way: when a voter's fingerprints fail, officials switch to facial recognition (Channels TV, 4 Feb 2023). In a parallel design, all traits are captured and fused together.",
      },
      {
        type: "note",
        heading: "Explanation: Where evidence can be combined",
        text: "Fusion is combining information before a final decision. At sensor level, combine measurements; at feature level, combine descriptions; at score level, combine numerical match evidence; at rank level, combine ordered candidate lists; at decision level, combine yes/no results. Earlier fusion can retain more information but needs compatible data.",
        items: [
          "Serial capture asks for additional evidence only when policy requires it, whereas parallel capture obtains all selected traits. At decision level, AND requires every required test to pass; OR needs at least one; majority needs more than half. A fingerprint fallback to face is not identical to requiring both to pass. Security depends on the rule and how often each modality is attacked or fails.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-50.png`,
        width: 1200,
        height: 320,
        alt: "Where evidence can be combined — original educational schematic or chart.",
        caption: "Supplementary figure 8.5 • Where evidence can be combined.",
      },
      {
        type: "text",
        heading: "8.6 Score normalisation and fusion",
        text: "Matchers produce scores on different scales (a fingerprint score 0–100; a face cosine similarity from −1 to 1), so scores must be normalised before combining. Two common methods:",
      },
      {
        type: "math",
        tex: "\\text{Min–max: }s'=\\frac{s-\\min}{\\max-\\min}\\qquad \\text{Z-score: }s'=\\frac{s-\\mu }{\\sigma }",
        caption: "Equation (8.2)",
      },
      {
        type: "text",
        text: "Common fusion rules on normalised scores: sum or mean rule (average them), max rule (take the highest), min rule (take the lowest), and weighted sum (give the more reliable matcher a larger weight).",
      },
      {
        type: "text",
        text: "Worked example 8.4. Fingerprint score 70 on 0–100 gives s′ = 0.70. Face cosine 0.60 on −1 to 1 gives s′ = (0.60 + 1) ÷ 2 = 0.80. Fused threshold 0.6.",
      },
      {
        type: "table",
        headers: ["Rule", "Fused score", "Decision"],
        rows: [
          ["Mean", "(0.70 + 0.80) ÷ 2 = 0.75", "Accept"],
          ["Max", "0.80", "Accept"],
          ["Min", "0.70", "Accept"],
          ["Weighted (0.7 finger, 0.3 face)", "0.7 × 0.70 + 0.3 × 0.80 = 0.73", "Accept"],
        ],
        heading: "Table 8.4: Score fusion rules applied (Worked example 8.4)",
      },
      {
        type: "text",
        text: "Now the finger is smudged and scores 40 (s′ = 0.40). Mean = 0.60 (accept, just), max = 0.80 (accept), min = 0.40 (reject). The min rule acts like an AND (both must be good), favouring security; the max rule acts like an OR, favouring convenience.",
      },
      {
        type: "text",
        text: "Decision-level example. Three matchers vote accept, reject, accept. AND → reject; OR → accept; majority → accept.",
      },
      {
        type: "note",
        heading: "Explanation: Putting different scores on the same scale",
        text: "A score of 70 out of 100 is not directly comparable with 0.6 on a −1 to 1 scale. Min–max normalisation maps x to (x−minimum)/(maximum−minimum). A face score of 0.2 maps to (0.2−(−1))/(1−(−1))=1.2/2=0.6. If a distance score is used, orient the transformed values consistently so higher always means more similar before combining.",
        items: [
          "For normalised scores 0.55, 0.60 and 0.80, mean=(0.55+0.60+0.80)/3=0.65; maximum=0.80; minimum=0.55. At threshold 0.60, mean and maximum accept, minimum rejects. For weights 0.5,0.3,0.2, weighted sum=0.275+0.18+0.16=0.615. Weights sum to one. Normalisation does not automatically calibrate scores into probabilities; validate the rule on separate data.",
        ],
      },
      {
        type: "note",
        heading: "Validation note: Fusion is not automatic calibration",
        text: "Min–max normalization puts numerical scores on a common range but does not make them comparable probabilities. Convert distance scores so larger scores mean more similarity before applying the illustrated rules; fit ranges and weights on validation data, and evaluate on separate test data.",
      },
      {
        type: "bullets",
        heading: "Summary",
        items: [
          "ABIS/AFIS systems perform 1:N searches; false matches grow roughly in proportion to database size.",
          "Binning, filtering and indexing cut search time; penetration rate measures how much is searched.",
          "Multibiometric systems combine several sensors, algorithms, instances, samples or traits.",
          "Fusion can occur at sensor, feature, score, rank or decision level; score-level fusion after normalisation is the most common.",
        ],
      },
      {
        type: "bullets",
        heading: "Exercises for Lecture 8",
        items: [
          "Distinguish ten-print-to-ten-print and latent-to-ten-print searches. Which is harder, and why?",
          "(Calc) A matcher has FMR = 10⁻⁶. Estimate the expected number of false matches when one probe is searched against a 100-million-record database. What does this mean for national-scale de-duplication?",
          "(Calc) Repeat Worked example 8.2 for 50,000 travellers a day and a watch list of 20 people.",
          "(Calc) A database is binned into four classes with proportions 0.1, 0.2, 0.3 and 0.4. Compute the expected penetration rate.",
          "Classify each as multi-sensor, multi-algorithm, multi-instance, multi-sample or multimodal: (a) NIMC ten-print capture; (b) BVAS fingerprint plus face; (c) a phone using RGB and depth cameras for face unlock; (d) three video frames averaged for one face match.",
          "Why is score-level fusion more popular than feature-level fusion?",
          "(Calc) Scores: fingerprint 55 (range 0–100), face 0.2 (range −1 to 1), voice 0.8 (range 0–1). Normalise with min–max and fuse with the mean, max and min rules. Decide each at a threshold of 0.6.",
          "Three matchers decide accept, reject, reject. What do AND, OR and majority voting give?",
          "Explain why fusing two uncorrelated traits (fingerprint and iris) helps more than fusing two very similar fingerprint matchers.",
          "Describe the advantages of BVAS's serial fingerprint-then-face design for voters in rural Nigeria.",
        ],
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────
  //  TOPIC 9 — BIOMETRIC DATA: RAW DATA, TEMPLATES, STORAGE, TRANSACTIONS, ERRORS AND QUALITY
  // ─────────────────────────────────────────────────────────────────
  {
    number: "9",
    title: "Biometric data: raw data, templates, storage, transactions, errors and quality",
    sections: [
      {
        type: "text",
        text: "What a biometric system stores, where it stores it and how good that data is decide its accuracy, cost and privacy risk, so data design is as important as the matching algorithm.",
      },
      {
        type: "text",
        text: "Objectives. Students should be able to: distinguish raw data from template data; describe how biometric data is captured, processed, compressed and exchanged using standards; compare central, card and on-device storage; describe biometric transactions and their records; identify sources of data errors; and explain quality measurement and quality upgrades.",
      },
      {
        type: "table",
        headers: ["", "Raw data (sample)", "Template (reference)"],
        rows: [
          [
            "What it is",
            "The captured image, audio or signal",
            "Extracted features: minutiae, IrisCode, embedding",
          ],
          [
            "Typical size",
            "Tens to hundreds of kilobytes per image",
            "Hundreds of bytes to a few kilobytes",
          ],
          [
            "Can it be re-processed with a better algorithm?",
            "Yes",
            "No: features from one algorithm are often unusable by another",
          ],
          [
            "Privacy risk",
            "Highest: a face image reveals appearance, age, sometimes health",
            "Lower, but templates can sometimes be reversed into a usable image",
          ],
          [
            "Interoperability",
            "Good, if a standard image format is used",
            "Poor unless a standard template format is used",
          ],
        ],
        heading: "9.1 Raw data versus template data — Table 9.1: Raw data versus template data",
      },
      {
        type: "text",
        text: "Many consumer systems discard the raw image after enrolment and keep only the template. National ID and police systems usually keep the raw images too, so that records can be re-processed when algorithms improve and examined by humans in disputes.",
      },
      {
        type: "text",
        text: "Worked example 9.1 (template size). An ISO-format minutiae record stores each minutia in about 6 bytes (position, angle, type and quality). A finger with 40 minutiae needs about 40 × 6 = 240 bytes plus a small header, compared with about 142 KB for the raw 388 × 374 image (Lecture 2): roughly 600 times smaller.",
      },
      {
        type: "note",
        heading: "Explanation: A photograph versus its numerical description",
        text: "Raw data is the original measurement, such as a fingerprint image; a template is a representation designed for comparison, such as a list of ridge positions and angles. Imagine a full photograph of a house versus a list of distances between its windows. The list is smaller but cannot necessarily reproduce all the details in the photo. Some templates can still reveal sensitive information or be reconstructed approximately.",
        items: [
          "In the manual, 40 minutiae × 6 bytes=240 bytes before headers. The original 388×374 8-bit image is 145,112 bytes. Ratio=145,112/240≈605. This illustrates why templates save storage; actual record sizes depend on the format. Do not treat a template as anonymous simply because it is a set of numbers.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-51.png`,
        width: 1200,
        height: 365,
        alt: "A photograph versus its numerical description — original educational schematic or chart.",
        caption: "Supplementary figure 9.1 • A photograph versus its numerical description.",
      },
      {
        type: "bullets",
        heading: "9.2 Data methods: capture, processing, compression and exchange",
        items: [
          "Capture: the sensor records the sample with metadata: date, device, operator, location, which finger or eye.",
          "Quality check: the sample is scored; poor samples are recaptured immediately (see 9.6).",
          "Processing: enhancement, segmentation and feature extraction (Lectures 2–7).",
          "Compression: raw images are compressed for storage and transmission. Fingerprints use WSQ (wavelet scalar quantization) at 500 ppi and JPEG 2000 at 1000 ppi (NIST IR 7839); faces use JPEG or JPEG 2000. Lossy compression must not destroy the features the matcher needs.",
          "Packaging and exchange: data is wrapped in a standard format so other systems can read it.",
        ],
      },
      {
        type: "table",
        headers: ["Standard", "Purpose"],
        rows: [
          [
            "ISO/IEC 19794 series, being replaced by ISO/IEC 39794",
            "Interchange formats for fingerprint images and minutiae, face, iris, voice and more",
          ],
          [
            "ANSI/NIST-ITL",
            "Format used by police and forensic systems to exchange records between agencies",
          ],
          [
            "CBEFF (ISO/IEC 19785)",
            "A common \"envelope\" holding any biometric record plus a header describing it",
          ],
          [
            "ICAO Doc 9303",
            "Face (and optional fingerprint/iris) images in e-passport chips",
          ],
        ],
        heading: "Table 9.2: Biometric data interchange standards",
      },
      {
        type: "text",
        text: "Source: ISO/IEC SC 37 business plan 2025.",
      },
      {
        type: "note",
        heading: "Explanation: From capture to a record that another system can read",
        text: "A biometric record consists of data plus metadata describing it. A fingerprint image without its finger label is like a school result without a student's name. Compression reduces the number of bytes; lossless compression allows exact recovery, while lossy compression discards some detail. A smaller file is useful only if important biometric features remain readable.",
        items: [
          "Interchange standards define how records are structured. CBEFF acts like a labelled envelope for biometric information. ICAO passport specifications address travel documents; ANSI/NIST-ITL and ISO/IEC formats address exchange in other contexts. Standard images may be readable across vendors while proprietary feature vectors remain incompatible. Check the applicable edition before implementing an exchange system.",
        ],
      },
      {
        type: "table",
        headers: ["Storage location", "How it works", "Advantages", "Disadvantages", "Example"],
        rows: [
          [
            "Central database",
            "All templates on a server; samples sent to it for matching",
            "Supports 1:N identification and de-duplication; easy to update",
            "Single target for hackers; network needed; privacy concerns",
            "NIMC identity database; BVN database",
          ],
          [
            "Smart card / token",
            "Template stored on the user's card",
            "User controls the data; no central honeypot; works offline",
            "Card can be lost; cannot support 1:N",
            "E-passport chip; biometric ID cards",
          ],
          [
            "Match-on-card",
            "Matching runs inside the card's chip; template never leaves it",
            "Strongest protection of the template",
            "Limited chip power; higher cost",
            "Some biometric payment and ID cards",
          ],
          [
            "On-device secure hardware",
            "Template kept in a phone's protected chip area; only \"yes/no\" leaves",
            "Template never leaves the device; fast",
            "Tied to one device",
            "Phone fingerprint and face unlock; passkeys",
          ],
          [
            "Distributed / cloud",
            "Templates split or encrypted across servers",
            "Scalable; can add encryption",
            "Complex; depends on provider security",
            "Cloud identity services",
          ],
        ],
        heading: "9.3 Where biometric data is stored — Table 9.3: Where biometric data can be stored",
      },
      {
        type: "text",
        text: "The key design rule: use the least centralised storage that still meets the purpose. Verification can often stay on a card or device; only identification and de-duplication truly need a central database.",
      },
      {
        type: "note",
        heading: "Explanation: Where the template lives matters",
        text: "A central server can search many enrolled records, useful for de-duplication, but concentrating data increases the consequences of a breach. On-card or on-device storage distributes risk; match-on-card means the comparison runs inside the card, rather than exporting its stored template. Protected hardware can restrict which software accesses secrets. Cloud storage is not automatically decentralised: its architecture determines who can access records.",
        items: [
          "Example: a university door checking one student may need only local verification. A national duplicate search needs access to a searchable gallery or a suitable distributed equivalent. Choose the least intrusive architecture that meets the purpose, protect communication and plan for outages and lost devices.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-52.png`,
        width: 1200,
        height: 255,
        alt: "Where the template lives matters — original educational schematic or chart.",
        caption: "Supplementary figure 9.3 • Where the template lives matters.",
      },
      {
        type: "text",
        heading: "9.4 Biometric transactions",
        text: "A transaction is one complete interaction with the system. The main types:",
      },
      {
        type: "table",
        headers: ["Transaction", "What happens", "Data recorded"],
        rows: [
          [
            "Enrolment",
            "First capture; quality check; de-duplication search; template stored",
            "Samples, templates, identity details, operator, time, device",
          ],
          [
            "Verification",
            "One sample against the claimed template",
            "Score, decision, time, device, claimed ID",
          ],
          ["Identification", "One sample against many", "Candidate list, scores, decision"],
          [
            "Update",
            "Template replaced or added after a good-quality match",
            "Old and new template versions",
          ],
          [
            "Revocation / deletion",
            "Record removed (for example, at end of retention period or on lawful request)",
            "Deletion record",
          ],
        ],
        heading: "Table 9.4: Types of biometric transaction",
      },
      {
        type: "text",
        text: "Every transaction should write an audit log: who, what, when, where, which device and what result. Logs support fraud investigation, error analysis, performance monitoring and legal accountability (for example, under the Nigeria Data Protection Act 2023). Logs must themselves be protected from tampering.",
      },
      {
        type: "note",
        heading: "Explanation: Following one transaction from start to finish",
        text: "A transaction is an entire interaction, not just the instant a finger touches a sensor. On enrolment, create the linked record; on verification, compare a new sample; on identification, search a gallery; on update, record a new version; on deletion, record that authorised removal occurred. An audit log is like a receipt of what happened: time, event type, authorised actor or device and result.",
        items: [
          "In a disputed bank transaction, a protected log may show that a verification succeeded, but that alone does not prove the customer personally authorised a payment. Logs should contain only necessary information, be protected from editing and avoid storing reusable biometric samples without justification.",
        ],
      },
      {
        type: "table",
        headers: ["Error type", "Example", "Consequence"],
        rows: [
          [
            "Failure to enrol (FTE)",
            "Worn fingerprints; eye conditions",
            "Person cannot use the system; needs a fallback",
          ],
          [
            "Failure to acquire (FTA)",
            "Smudged finger, poor light, background noise",
            "Recapture; adds to false rejections",
          ],
          [
            "Poor-quality enrolment",
            "Template made from a blurred image",
            "Repeated false rejections for that person for years",
          ],
          [
            "Wrong linkage",
            "Right finger's print stored as the left; template linked to the wrong person's name",
            "False rejection of the genuine user, or a false identity",
          ],
          [
            "Duplicate records",
            "Same person enrolled twice under different names",
            "Fraud, ghost workers, double voting",
          ],
          [
            "Transmission and storage errors",
            "Corrupted file; failed upload",
            "Missing or unusable records",
          ],
          [
            "Operator errors",
            "Wrong finger sequence; skipped quality check",
            "Bad data enters the database",
          ],
        ],
        heading: "9.5 Errors in biometric data — Table 9.5: Errors in biometric data",
      },
      {
        type: "text",
        text: "Worked example 9.2. A bank enrols 10,000 customers. 2% fail to enrol, and of those enrolled, 3% have poor-quality templates that are falsely rejected 20% of the time instead of the normal 1%. FTE customers: 200. Enrolled: 9,800, of whom 294 have poor templates. Expected false rejections per 100 logins across all enrolled customers: (9,506 × 0.01 + 294 × 0.20) ÷ 9,800 × 100 = (95.06 + 58.8) ÷ 98 ≈ 1.57. Just 3% bad templates raise the overall false rejection rate from 1% to about 1.6%, and the cost falls on a small group of customers who will complain repeatedly.",
      },
      {
        type: "note",
        heading: "Explanation: Why enrolment errors can follow someone for years",
        text: "Failure to enrol (FTE) means a person never obtains a usable reference. Failure to acquire (FTA) means a particular capture attempt does not supply a usable sample. A wrong label can cause repeated errors even when the image itself is sharp. A poor reference can similarly make later high-quality attempts difficult to match.",
        items: [
          "Break down the original 10,000-customer example: 2% means 2 out of every 100, so 200 fail to enrol and 9,800 enrol. Of those, 3%×9,800=294 have poor templates and 9,506 have ordinary ones. Expected rejections per one attempt each are 294×0.20+9,506×0.01=153.86. Divide by 9,800 and multiply by 100 for 1.57%. Fractional expected counts are long-run averages, not actual fractions of people.",
        ],
      },
      {
        type: "text",
        heading: "9.6 Quality and quality upgrades",
        text: "Measuring quality. Sample quality is scored automatically at capture. NIST's NFIQ 2 gives fingerprints a score from 0 to 100; ISO/IEC 29794 defines quality measures for several modalities, including face (part 5). Quality factors include:",
      },
      {
        type: "bullets",
        items: [
          "Fingerprint: contrast, ridge clarity, size of print area, number of minutiae, dryness or wetness.",
          "Face: sharpness, lighting, pose, eyes open, no occlusion, neutral expression.",
          "Iris: focus, visible iris area, pupil size, reflections.",
          "Voice: background noise, loudness, duration of speech.",
        ],
      },
      {
        type: "text",
        text: "A higher quality score at enrolment strongly predicts fewer errors later, so quality control at enrolment is the cheapest place to prevent errors.",
      },
      {
        type: "text",
        text: "Quality upgrades keep the stored data good over time:",
      },
      {
        type: "bullets",
        items: [
          "Recapture at enrolment until a minimum quality score is reached.",
          "Multiple templates per person (several impressions or several fingers).",
          "Template update (adaptation): after a confident, high-quality match, add or replace the template to track gradual change such as ageing. Only update on very confident matches, or an impostor could slowly poison the template.",
          "Periodic re-enrolment: for children, whose traits change, and for faces after many years.",
          "Algorithm upgrades: re-extract templates from stored raw images with a better algorithm, which is possible only if raw images are kept.",
          "Data cleansing: periodic de-duplication and correction of linkage errors.",
        ],
      },
      {
        type: "note",
        heading: "Explanation: Improving quality before and after enrolment",
        text: "Quality asks whether the sample is suitable for reliable recognition, not whether it belongs to the claimed identity. A blurred face can be genuine yet unsuitable. NFIQ 2 measures fingerprint image quality; other modalities have their own quality measures. Inspect focus, contrast, visible area, noise and capture conditions. Quality scores and match scores are different.",
        items: [
          "A system should recapture weak enrolment samples, use accessible alternatives and track changes in quality over time. Template adaptation may help ageing, but updating after an uncertain match can contaminate the reference. Require strong evidence, approval where appropriate and an audit trail. Keeping raw images for algorithm upgrades trades convenience against storage and privacy risk; retention must be justified.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-53.png`,
        width: 1200,
        height: 350,
        alt: "Improving quality before and after enrolment — original educational schematic or chart.",
        caption: "Supplementary figure 9.6 • Improving quality before and after enrolment.",
      },
      {
        type: "note",
        heading: "Validation note: Templates and quality measurement",
        text: "A template is not necessarily anonymous or irreversible. The 240-byte example excludes headers, indexing, encryption and backups. Quality measures are algorithm- and sensor-dependent; more detected minutiae does not always mean better quality because false features may inflate the count. Evaluate whether quality predicts actual recognition errors.",
      },
      {
        type: "bullets",
        heading: "Summary",
        items: [
          "Raw data is large, reusable and highly sensitive; templates are compact but algorithm-specific.",
          "Standards (ISO/IEC 19794/39794, ANSI/NIST-ITL, CBEFF) make data exchangeable.",
          "Storage ranges from central databases (needed for 1:N) to cards and devices (safer for verification).",
          "Every transaction should be logged; data errors at enrolment cause lasting problems; quality control and upgrades keep data usable.",
        ],
      },
      {
        type: "bullets",
        heading: "Exercises for Lecture 9",
        items: [
          "Give three differences between raw biometric data and template data. Which should a phone keep? Which should a national ID agency keep? Justify.",
          "(Calc) A national system stores, for each of 100 million people, ten fingerprint images of 15 KB each (compressed), one 20 KB face image and ten minutiae templates of 300 bytes. Estimate the total storage in terabytes.",
          "Compare central database storage and match-on-card storage for (a) a university staff access system and (b) NIN de-duplication.",
          "List the data a well-designed system should log for a verification transaction, and explain how the log helps investigate a disputed bank withdrawal.",
          "Explain how a wrong-finger linkage error at enrolment leads to repeated false rejections.",
          "(Calc) Repeat Worked example 9.2 with 5% poor-quality templates that are falsely rejected 30% of the time.",
          "Why is template update risky, and what rule reduces the risk?",
          "Why does keeping raw images make algorithm upgrades possible but increase privacy risk?",
          "(Lab) Collect 20 fingerprint images of varying quality from a public dataset. Rank them by eye from best to worst, then by a simple measure (for example, mean local variance or number of minutiae found). Do the rankings agree?",
        ],
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────
  //  TOPIC 10 — BIOMETRIC MATCHING BASICS: ENROLMENT, AUTHENTICATION AND THE MATCH THRESHOLD
  // ─────────────────────────────────────────────────────────────────
  {
    number: "10",
    title: "Biometric matching basics: enrolment, authentication and the match threshold",
    sections: [
      {
        type: "text",
        text: "A matcher never says \"same person\" or \"different person\" outright; it outputs a score, and a threshold chosen by the system owner turns that score into a decision, trading false accepts against false rejects.",
      },
      {
        type: "text",
        text: "Objectives. Students should be able to: describe the enrolment and authentication processes step by step; define correct (genuine) and incorrect (impostor) users and the four possible outcomes; explain genuine and impostor score distributions; apply a threshold to similarity and distance scores; choose a threshold for a given application; and calculate the effect of multiple attempts.",
      },
      {
        type: "bullets",
        heading: "10.1 Enrolment",
        items: [
          "Identity proofing: confirm who the person is from documents or existing records (for example, birth certificate, existing NIN). Biometrics links a body to an identity; it cannot prove that the identity itself is true.",
          "Capture: take several samples (for example, three impressions of each finger, or a face photo at set pose and lighting).",
          "Quality check: reject and recapture poor samples.",
          "Feature extraction: create templates.",
          "De-duplication (for identity systems): search the new templates against the whole database to make sure the person is not already enrolled under another name.",
          "Storage: save the templates (and raw data if required), linked to the identity.",
          "Confirmation: often a verification attempt immediately after enrolment to check the template works.",
        ],
      },
      {
        type: "note",
        heading: "Explanation: Registering a person is not the same as proving their name",
        text: "Identity proofing connects an identity claim to trusted evidence. Biometric enrolment connects a physical or behavioural characteristic to the proven identity record. If the operator registers the wrong name, a perfectly accurate fingerprint matcher may repeatedly recognise the wrong labelled record.",
        items: [
          "Consider a university identity card: confirm admission details first, capture several good-quality samples, extract templates, check for duplicates if needed, store the reference, then verify that it works. Do not accept a weak sample just to finish enrolment quickly. A fallback route is necessary for students who cannot provide the selected trait.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-54.png`,
        width: 1200,
        height: 320,
        alt: "Registering a person is not the same as proving their name — original educational schematic or chart.",
        caption: "Supplementary figure 10.1 • Registering a person is not the same as proving their name.",
      },
      {
        type: "bullets",
        heading: "10.2 Authentication (verification)",
        items: [
          "The user claims an identity (account number, card, username).",
          "The system retrieves the enrolled template for that identity.",
          "A fresh sample is captured, quality-checked and turned into a query template.",
          "The matcher computes a score comparing the query with the enrolled template.",
          "The decision module compares the score with the threshold and accepts or rejects.",
          "The transaction is logged; on rejection, the user may retry or use a fallback (PIN, OTP, staff check).",
        ],
      },
      {
        type: "note",
        heading: "Explanation: Checking a fresh sample against a reference",
        text: "At login the user makes a claim, such as typing a username. The system retrieves that account's reference and creates a new query from the current capture. The matcher produces a score. The decision rule determines whether that evidence is sufficient; the application then applies other requirements, such as a second factor.",
        items: [
          "For a similarity score of 0.78 and threshold 0.75, the comparison passes; at 0.80 it fails. A rejected comparison may be caused by poor quality, the wrong finger or an impostor. Give the user a secure recovery option without exposing detailed information that would aid misuse.",
        ],
      },
      {
        type: "bullets",
        heading: "10.3 Correct users, incorrect users and the four outcomes",
        items: [
          "A correct user (genuine user) is the person whose identity is claimed. A comparison of their sample with their own template is a genuine (mated) comparison.",
          "An incorrect user (impostor, or non-mated comparison) is anyone else, whether an attacker or simply a person who typed the wrong account number.",
        ],
      },
      {
        type: "table",
        headers: ["", "System accepts", "System rejects"],
        rows: [
          [
            "Correct (genuine) user",
            "True accept (correct)",
            "False reject (Type II error, false non-match)",
          ],
          [
            "Incorrect user (impostor)",
            "False accept (Type I error, false match)",
            "True reject (correct)",
          ],
        ],
        heading: "Table 10.1: The four possible matching outcomes",
      },
      {
        type: "text",
        text: "False accepts hurt security; false rejects hurt convenience (and cost money in staff time and lost customers).",
      },
      {
        type: "note",
        heading: "Explanation: Four outcomes: reality versus the system's decision",
        text: "Think of a school gatekeeper checking a student's identity. There are two facts: whether the person really is the claimed student, and whether the gatekeeper admits them. A genuine student admitted is a true accept; a genuine student refused is a false reject. A different person admitted is a false accept; a different person refused is a true reject.",
        items: [
          "The words true and false describe whether the decision agrees with reality, not whether the person is good or bad. An accidental wrong username also creates a non-mated comparison. To measure errors, the tester must know the true label independently of the matcher.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-55.png`,
        width: 1200,
        height: 342,
        alt: "Four outcomes: reality versus the system's decision — original educational schematic or chart.",
        caption: "Supplementary figure 10.3 • Four outcomes: reality versus the system's decision.",
      },
      {
        type: "text",
        heading: "10.4 Score distributions",
        text: "If we collect many genuine scores and many impostor scores and plot each as a histogram, we get two hills:",
      },
      {
        type: "bullets",
        items: [
          "Genuine scores are mostly high (for a similarity score), because samples of the same person are alike.",
          "Impostor scores are mostly low, because different people differ.",
          "The hills overlap: some genuine attempts score low (dry finger, bad pose) and some impostors score high (look-alikes). Wherever the threshold is placed, some errors occur in the overlap.",
        ],
      },
      {
        type: "text",
        text: "The less the hills overlap, the better the system. Better sensors, better algorithms, quality control and multibiometrics all push the hills apart.",
      },
      {
        type: "note",
        heading: "Explanation: Why the two score distributions overlap",
        text: "A histogram groups numerical scores into ranges and counts how often each range occurs. Similarity scores from genuine users usually cluster towards the higher end; non-mated scores tend to be lower. A genuine user with a poor sample may fall in the low-score group, and a similar-looking stranger may fall in the high-score group. These overlaps make threshold decisions imperfect.",
        items: [
          "The diagram uses synthetic distributions, not real trial data. A vertical threshold line separates accepted from rejected similarity scores. The genuine area to its left represents false non-matches; the impostor area to its right represents false matches. Better separation generally reduces both errors at suitable thresholds.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-56.png`,
        width: 1441,
        height: 542,
        alt: "Why the two score distributions overlap — original educational schematic or chart.",
        caption: "Supplementary figure 10.4 • Why the two score distributions overlap.",
      },
      {
        type: "text",
        heading: "10.5 The match threshold",
        text: "For a similarity score s (higher means more alike), accept if s ≥ t. For a distance score d (lower means more alike, such as the iris Hamming distance), accept if d ≤ t.",
      },
      {
        type: "bullets",
        items: [
          "Raising a similarity threshold makes the system stricter: fewer false accepts, more false rejects.",
          "Lowering it makes the system more lenient: fewer false rejects, more false accepts.",
          "The threshold lives in the decision module. Changing it never changes the scores, only the decisions.",
        ],
      },
      {
        type: "text",
        text: "Worked example 10.1. A face system outputs similarity scores 0–1. Five genuine attempts: 0.91, 0.84, 0.77, 0.69, 0.55. Five impostor attempts: 0.12, 0.30, 0.41, 0.58, 0.72.",
      },
      {
        type: "table",
        headers: [
          "Threshold",
          "Genuine rejected",
          "False reject rate",
          "Impostors accepted",
          "False accept rate",
        ],
        rows: [
          ["0.50", "none", "0%", "0.58, 0.72", "40%"],
          ["0.60", "0.55", "20%", "0.72", "20%"],
          ["0.75", "0.69, 0.55", "40%", "none", "0%"],
        ],
        heading: "Table 10.2: Error rates at three thresholds (Worked example 10.1)",
      },
      {
        type: "text",
        text: "At 0.60 the two error rates are equal (20%): this is the equal error point for this small sample.",
      },
      {
        type: "note",
        heading: "Explanation: The threshold is a decision boundary, not a new score",
        text: "For similarity scores, greater means more alike: accept if s≥t. For distance scores, smaller means more alike: accept if d≤t. Equality is accepted in both rules stated in the manual. Raising a similarity threshold makes acceptance harder; lowering a distance threshold makes it harder. Changing the threshold does not change the measured score.",
        items: [
          "Using the original five genuine and five impostor scores, at t=0.60 only genuine score 0.55 fails (1/5=20%), and impostor score 0.72 passes (1/5=20%). At t=0.75 two genuine scores fail and no impostor passes. These results refer to the ten example comparisons, not the accuracy of all face systems.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-57.png`,
        width: 1441,
        height: 542,
        alt: "The threshold is a decision boundary, not a new score — original educational schematic or chart.",
        caption: "Supplementary figure 10.5 • The threshold is a decision boundary, not a new score.",
      },
      {
        type: "text",
        heading: "10.6 Setting a threshold",
        text: "The right threshold depends on the cost of each type of error:",
      },
      {
        type: "table",
        headers: ["Application", "Which error is worse?", "Threshold choice"],
        rows: [
          [
            "Bank vault or server room",
            "False accept (intruder)",
            "High (strict); accept more false rejects",
          ],
          [
            "Moving large sums by mobile banking",
            "False accept (fraud)",
            "High, plus a second factor",
          ],
          [
            "Phone unlock",
            "False reject (annoyance)",
            "Moderate; PIN fallback covers rejects",
          ],
          [
            "Exam hall attendance",
            "False reject (student wrongly marked absent)",
            "Moderate to lenient, with staff override",
          ],
          [
            "Police watch list at an airport",
            "Missing a wanted person, but false alarms are costly too",
            "Set by alarm capacity; humans review hits",
          ],
          [
            "Forensic search (shortlist for an examiner)",
            "Missing the true suspect",
            "Lenient; return the top candidates for human review",
          ],
        ],
        heading: "Table 10.3: Choosing a threshold for different applications",
      },
      {
        type: "text",
        text: "Common policies for fixing the threshold:",
      },
      {
        type: "bullets",
        items: [
          "Target false accept rate: choose the lowest threshold that keeps FAR at or below a required level (for example, 1 in 10,000). This is the usual approach in security.",
          "Equal error rate (EER) point: where FAR = FRR. Convenient for comparing systems, rarely used in operation.",
          "Minimum cost: choose t to minimise C = c_FA × FAR × P(impostor) + c_FR × FRR × P(genuine), where c_FA and c_FR are the costs of each error.",
        ],
      },
      {
        type: "text",
        text: "Worked example 10.2 (minimum cost). Using the table in 10.1, suppose a false accept costs ₦500,000 (fraud) and a false reject costs ₦2,000 (staff time), and 1% of attempts are impostors. Expected cost per attempt:",
      },
      {
        type: "bullets",
        items: [
          "t = 0.50: 500,000 × 0.40 × 0.01 + 2,000 × 0 × 0.99 = ₦2,000.",
          "t = 0.60: 500,000 × 0.20 × 0.01 + 2,000 × 0.20 × 0.99 = 1,000 + 396 = ₦1,396.",
          "t = 0.75: 500,000 × 0 × 0.01 + 2,000 × 0.40 × 0.99 = ₦792.",
        ],
      },
      {
        type: "text",
        text: "The strict threshold 0.75 is cheapest here, because fraud is so costly.",
      },
      {
        type: "note",
        heading: "Explanation: Choosing a threshold according to harm",
        text: "A strict threshold may be appropriate for a high-value transfer because a false acceptance is expensive. An attendance system may value avoiding false rejections and use staff review rather than automatically marking someone absent. The threshold should be chosen on validation data before testing, not tuned to look good on the final test.",
        items: [
          "Expected cost means the average cost over many attempts. For t=0.60 in the manual, the impostor contribution is ₦500,000×0.20×0.01=₦1,000. The genuine contribution is ₦2,000×0.20×0.99=₦396. Total=₦1,396 per attempt. Multiplication combines the cost and probability of an event; addition combines the two types of loss. The result depends on the assumed costs and proportion of genuine/impostor attempts, not merely EER.",
        ],
      },
      {
        type: "text",
        heading: "10.7 Multiple attempts",
        text: "Most systems allow several tries. With up to k independent attempts, accepting if any attempt succeeds:",
      },
      {
        type: "math",
        tex: "{\\text{FRR}}_{k}={\\text{FRR}}^{k}\\qquad {\\text{FAR}}_{k}=1-{\\left(1-\\text{FAR}\\right)}^{k}",
        caption: "Equation (10.1)",
      },
      {
        type: "text",
        text: "Worked example 10.3. FRR = 10% and FAR = 1% per attempt, with 3 attempts allowed. FRR₃ = 0.1³ = 0.001 (0.1%). FAR₃ = 1 − 0.99³ = 1 − 0.9703 = 0.0297 (about 3%). Retries make life easier for genuine users but nearly triple an impostor's chance. Real attempts by the same person are not fully independent, so true improvements are smaller; lock-outs after a few failures limit the impostor's gain.",
      },
      {
        type: "note",
        heading: "Explanation: What changes when a person can retry",
        text: "Suppose a genuine attempt fails with probability q. If k attempts are independent, all fail with probability qᵏ. An impostor succeeds on at least one of k independent attempts with probability 1−(1−p)ᵏ, where p is the per-attempt false-accept probability. The subtraction is easier than counting all ways a success might occur.",
        items: [
          "With q=0.10 and p=0.01, three allowed attempts give 0.10³=0.001 (0.1% genuine rejection) and 1−0.99³=0.029701 (2.97% impostor acceptance). In practice repeated attempts may share the same poor-quality sample or attack conditions. Use measured session-level rates, limited retries and a secure fallback rather than assume independence.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-58.png`,
        width: 1441,
        height: 542,
        alt: "What changes when a person can retry — original educational schematic or chart.",
        caption: "Supplementary figure 10.7 • What changes when a person can retry.",
      },
      {
        type: "note",
        heading: "Validation note: Retry and threshold assumptions",
        text: "The equations FRR_n = FRR^n and FAR_n = 1 − (1 − FAR)^n assume independent attempts, the same per-attempt probabilities, and acceptance if any attempt succeeds. Real retries may be correlated. The expected-cost calculations compare only the listed threshold options, not every possible threshold.",
      },
      {
        type: "bullets",
        heading: "Summary",
        items: [
          "Enrolment links a trait to a proven identity; authentication compares a fresh sample with the enrolled template.",
          "There are four outcomes: true accept, false accept, true reject, false reject.",
          "Genuine and impostor score distributions overlap, so errors are unavoidable.",
          "The threshold sets the balance between security (false accepts) and convenience (false rejects), and should reflect the costs of each error.",
          "Retries reduce false rejects but increase false accepts.",
        ],
      },
      {
        type: "bullets",
        heading: "Exercises for Lecture 10",
        items: [
          "List the steps of enrolment for a national ID system. Which step stops one person from holding two NINs?",
          "Draw the 2 × 2 outcome table and name each cell. Which cell represents fraud?",
          "An iris system reports a Hamming distance of 0.29 and its threshold is 0.33. Is the claim accepted? What happens if the threshold is lowered to 0.27?",
          "(Calc) Genuine similarity scores: 88, 79, 75, 70, 62, 51. Impostor scores: 20, 34, 45, 58, 66, 73. Compute FAR and FRR at thresholds 50, 60, 70 and 80. Where is the equal error point?",
          "For each application, state whether you would set a high or low threshold and why: (a) unlocking a hostel room; (b) authorising a ₦5 million transfer; (c) a church attendance register; (d) checking a suspect against a crime database.",
          "(Calc) Using your answer to Exercise 4, a false accept costs ₦200,000, a false reject costs ₦1,000, and 2% of attempts are impostors. Which threshold minimises expected cost?",
          "(Calc) FRR = 5% and FAR = 0.5% per attempt. Compute FRR and FAR for 2 and 5 allowed attempts. Recommend a number of attempts for an ATM.",
          "Explain why biometrics cannot prove that an identity is genuine at enrolment, and what must be done instead.",
          "Sketch genuine and impostor score histograms for (a) a good system and (b) a poor system. Mark a threshold and shade the false accept and false reject regions.",
        ],
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────
  //  TOPIC 11 — MEASURING MATCHING PERFORMANCE: GROUND TRUTH, ERROR RATES AND GRAPHS
  // ─────────────────────────────────────────────────────────────────
  {
    number: "11",
    title: "Measuring matching performance: ground truth, error rates and graphs",
    sections: [
      {
        type: "text",
        text: "A biometric system is only as good as its measured error rates, and those rates are meaningful only when computed from correctly labelled test data, at stated thresholds, and with enough comparisons to trust them.",
      },
      {
        type: "text",
        text: "Objectives. Students should be able to: explain ground truth and how test data is organised; count genuine and impostor comparisons; compute FMR, FNMR, FTE, FTA, FAR, FRR, EER and HTER; draw and interpret FMR/FNMR-versus-threshold, ROC, DET and CMC graphs; compute rank-k accuracy; and judge whether a test is large enough.",
      },
      {
        type: "text",
        heading: "11.1 Ground truth and matching data",
        text: "Ground truth is the known, correct answer for every test comparison: whether two samples truly come from the same person. It comes from careful data collection: each sample is labelled with a subject ID and instance (for example, \"subject 017, right index, impression 3\") at capture time. Without reliable ground truth, error rates are meaningless: a mislabelled sample turns a correct decision into an apparent error.",
      },
      {
        type: "text",
        text: "Test data is organised as:",
      },
      {
        type: "bullets",
        items: [
          "Gallery (enrolment set): the templates enrolled in the system.",
          "Probe set: the samples presented for matching.",
          "Genuine (mated) pairs: probe and gallery from the same subject and trait.",
          "Impostor (non-mated) pairs: probe and gallery from different subjects.",
        ],
      },
      {
        type: "text",
        text: "The result of a test is a score matrix: each probe against each gallery template, labelled genuine or impostor from the ground truth.",
      },
      {
        type: "text",
        text: "Counting comparisons. With N subjects and k samples each, comparing every sample with every other sample (each pair once):",
      },
      {
        type: "math",
        tex: "\\text{Genuine}=N\\,\\frac{k\\left(k-1\\right)}{2}\\qquad \\text{Impostor}=\\frac{Nk\\,\\left(Nk-k\\right)}{2}",
        caption: "Equation (11.1)",
      },
      {
        type: "text",
        text: "Worked example 11.1. FVC2002 has 100 fingers × 8 impressions per database. Genuine pairs = 100 × (8 × 7 ÷ 2) = 2,800. All pairs = 800 × 799 ÷ 2 = 319,600, so impostor pairs = 319,600 − 2,800 = 316,800, which matches the formula (800 × 792 ÷ 2). Impostor comparisons usually far outnumber genuine ones.",
      },
      {
        type: "text",
        text: "Types of evaluation. A technology evaluation tests algorithms on a fixed, shared dataset (for example, NIST FRTE). A scenario evaluation tests a complete system with volunteers in a mock setting. An operational evaluation measures a deployed system with real users. Results usually get worse from technology to operational testing.",
      },
      {
        type: "note",
        heading: "Explanation: Ground truth and counting pairs without double-counting",
        text: "Ground truth is the independently established correct label, like an answer key prepared before marking an exam. A gallery contains enrolled references; probes are test samples. Genuine comparisons use the same person and relevant instance; impostor comparisons use different people or non-mated instances as defined by the protocol.",
        items: [
          "For N people with k samples each, genuine pairs=N×k(k−1)/2. The division by two avoids counting A compared with B and B compared with A twice. Total pairs=(Nk)(Nk−1)/2. Impostor pairs=total−genuine. With 3 people and 2 samples each, genuine=3×2×1/2=3; total=6×5/2=15; impostor=12. Technology, scenario and operational testing differ in how much of the real environment they include.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-59.png`,
        width: 1200,
        height: 255,
        alt: "Ground truth and counting pairs without double-counting — original educational schematic or chart.",
        caption: "Supplementary figure 11.1 • Ground truth and counting pairs without double-counting.",
      },
      {
        type: "text",
        heading: "11.2 The error rates",
        text: "Let G be the set of genuine scores, I the set of impostor scores, and accept when s ≥ t:",
      },
      {
        type: "math",
        tex: "\\text{FMR}\\left(t\\right)=\\frac{\\#\\{s\\in I:s\\ge t\\}}{|I|}\\qquad \\text{FNMR}\\left(t\\right)=\\frac{\\#\\{s\\in G:s<t\\}}{|G|}",
        caption: "Equation (11.2)",
      },
      {
        type: "table",
        headers: ["Metric", "Meaning", "Level"],
        rows: [
          [
            "FMR (false match rate)",
            "Fraction of impostor comparisons wrongly declared a match",
            "Matcher",
          ],
          [
            "FNMR (false non-match rate)",
            "Fraction of genuine comparisons wrongly declared a non-match",
            "Matcher",
          ],
          [
            "FTE (failure to enrol)",
            "Fraction of people who could not be enrolled",
            "System",
          ],
          [
            "FTA (failure to acquire)",
            "Fraction of attempts with no usable sample",
            "System",
          ],
          [
            "FAR (false accept rate)",
            "System-level false accepts, including capture failures",
            "System",
          ],
          [
            "FRR (false reject rate)",
            "System-level false rejects, including capture failures",
            "System",
          ],
          ["EER (equal error rate)", "The error rate where FMR = FNMR", "Summary"],
          [
            "HTER (half total error rate)",
            "(FMR + FNMR) ÷ 2 at a threshold fixed in advance",
            "Summary",
          ],
        ],
        heading: "Table 11.1: Biometric error rate metrics",
      },
      {
        type: "text",
        text: "FMR/FNMR describe the matching algorithm; FAR/FRR describe the whole system as users experience it. Many texts use the pairs interchangeably, but the distinction matters when capture fails often. For single attempts, the commonly used link is:",
      },
      {
        type: "math",
        tex: "\\text{FAR}=\\text{FMR}\\,\\left(1-\\text{FTA}\\right)\\qquad \\text{FRR}=\\text{FTA}+\\text{FNMR}\\,\\left(1-\\text{FTA}\\right)",
        caption: "Equation (11.3)",
      },
      {
        type: "text",
        text: "These forms follow the approach of ISO/IEC 19795-1 (biometric performance testing); check the standard's exact wording before using them in examinations.",
      },
      {
        type: "note",
        heading: "Explanation: Understanding the denominator in every error rate",
        text: "FMR = false matches / number of non-mated comparisons; FNMR = false non-matches / number of mated comparisons. Do not divide either by the total of both kinds. FTE divides failed enrolments by people attempting enrolment; FTA divides failed acquisitions by relevant capture attempts. HTER=(FMR+FNMR)/2; EER is the value where the two matcher error rates are equal or interpolated to equality.",
        items: [
          "Under the manual's simplified single-attempt policy (capture failure rejects and a common FTA applies), FAR=(1−FTA)×FMR and FRR=FTA+(1−FTA)×FNMR. Example: FTA=0.05, FMR=0.02, FNMR=0.10 gives FAR=0.019=1.9% and FRR=0.05+0.95×0.10=0.145=14.5%. If genuine and impostor acquisition failure rates differ, calculate them separately. Always state your denominator and policy.",
        ],
      },
      {
        type: "note",
        heading: "Validation note: Capture-failure formulas and denominators",
        text: "For single attempts rejected on capture failure, FAR = (1 − FTA_i) × FMR and FRR = FTA_g + (1 − FTA_g) × FNMR, using impostor and genuine acquisition-failure rates respectively and matcher rates conditional on successful acquisition. The manual uses a shared FTA for both populations as a simplifying assumption. State the test protocol explicitly.",
      },
      {
        type: "text",
        heading: "11.3 Worked example: computing the error rates",
        text: "A fingerprint test gives 10 genuine and 10 impostor similarity scores (0–100):",
      },
      {
        type: "bullets",
        items: [
          "Genuine: 92, 88, 85, 81, 78, 74, 70, 66, 58, 45",
          "Impostor: 12, 18, 22, 25, 30, 35, 41, 48, 55, 63",
        ],
      },
      {
        type: "table",
        headers: [
          "Threshold t",
          "Genuine rejected (s < t)",
          "FNMR",
          "Impostors accepted (s ≥ t)",
          "FMR",
          "HTER",
        ],
        rows: [
          ["40", "none", "0%", "41, 48, 55, 63", "40%", "20%"],
          ["50", "45", "10%", "55, 63", "20%", "15%"],
          ["57", "45", "10%", "63", "10%", "10%"],
          ["60", "58, 45", "20%", "63", "10%", "15%"],
          ["70", "66, 58, 45", "30%", "none", "0%", "15%"],
          ["80", "78, 74, 70, 66, 58, 45", "60%", "none", "0%", "30%"],
        ],
        heading: "Table 11.2: Error rates at six thresholds (Section 11.3)",
      },
      {
        type: "text",
        text: "FMR and FNMR are equal (10%) for any threshold above 55 and up to 58, so EER ≈ 10%.",
      },
      {
        type: "image",
        src: `${IMG}/fig-60.png`,
        width: 1344,
        height: 692,
        alt: "Scores from Worked example 11.3 · error rates computed at every integer threshold",
        caption: "Figure 11.1: FMR and FNMR against threshold for the scores in Section 11.3",
      },
      {
        type: "text",
        text: "The ticks under the axis are the individual scores; each step in a curve happens exactly where the threshold passes one of them.",
      },
      {
        type: "text",
        text: "Adding capture failures. If 5% of attempts fail to capture (FTA = 0.05), then at t = 60: FAR = 0.10 × 0.95 = 9.5% and FRR = 0.05 + 0.20 × 0.95 = 24%.",
      },
      {
        type: "note",
        heading: "Explanation: Reading the example as actual counts",
        text: "There are ten genuine scores and ten impostor scores. At threshold 60, genuine scores 58 and 45 are rejected (2/10=20% FNMR). Impostor score 63 is accepted (1/10=10% FMR). HTER=(20%+10%)/2=15%. At t=57, one genuine fails and one impostor passes, so both rates are 10%. For this sample, all thresholds greater than 55 and no greater than 58 have the same EER.",
        items: [
          "At t=60 with 5% FTA, apply the whole-system formulas: FAR=0.95×10%=9.5%; FRR=5%+0.95×20%=24%. The distinction matters because a failed sensor reading is not the same as a failed match. A score histogram shows counts; a threshold graph shows the consequences of a particular rule.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-61.png`,
        width: 1441,
        height: 542,
        alt: "Reading the example as actual counts — original educational schematic or chart.",
        caption: "Supplementary figure 11.3 • Reading the example as actual counts.",
      },
      {
        type: "table",
        headers: ["Graph", "x-axis", "y-axis", "How to read it"],
        rows: [
          [
            "Score histograms",
            "Score",
            "Count of genuine and impostor scores",
            "Less overlap = better system",
          ],
          ["FMR/FNMR vs threshold", "Threshold", "Error rate", "The crossing point is the EER"],
          [
            "ROC curve",
            "FMR (often log scale)",
            "1 − FNMR (true match rate)",
            "Curve closer to the top-left = better",
          ],
          [
            "DET curve",
            "FMR",
            "FNMR, both on normal-deviate (probit) scales",
            "Curves become near straight lines; closer to the origin = better",
          ],
          [
            "CMC curve",
            "Rank k",
            "Identification rate (fraction with the correct person in the top k)",
            "Higher and steeper = better",
          ],
        ],
        heading: "11.4 Performance graphs — Table 11.3: Performance graphs and how to read them",
      },
      {
        type: "text",
        text: "To draw an ROC or DET curve, sweep the threshold from the lowest to the highest score, compute (FMR, FNMR) at each threshold and plot the points. From the table above, the ROC points (FMR, 1 − FNMR) include (40%, 100%), (20%, 90%), (10%, 90%), (10%, 80%), (0%, 70%) and (0%, 40%).",
      },
      {
        type: "note",
        heading: "Explanation: How to read the different performance graphs",
        text: "ROC plots FMR horizontally and true match rate (1−FNMR) vertically. Good performance is near the top-left: few false matches and many correct genuine matches. DET plots the two error rates using normal-deviate axes; on both error axes, smaller is better. It is not the same as a standard linear FMR/FNMR plot. A histogram shows distributions, while an error-versus-threshold plot helps select a working threshold.",
        items: [
          "At t=60 in the original data, FMR=10% and FNMR=20%, so the ROC point is (10%,80%). To build a curve, sweep all distinct score cutoffs plus endpoints and recompute rates at each cutoff. A CMC graph answers a different question: how often is the correct identity among the top k candidates? It does not measure the same thing as an ROC curve.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-62.png`,
        width: 1441,
        height: 542,
        alt: "How to read the different performance graphs — original educational schematic or chart.",
        caption: "Supplementary figure 11.4 • How to read the different performance graphs.",
      },
      {
        type: "text",
        heading: "11.5 Identification performance: CMC and rank-k",
        text: "In closed-set identification (everyone searched is enrolled), the system ranks all gallery identities by score. The rank of a probe is the position of its true identity in that list. Rank-k accuracy is the fraction of probes whose true identity is in the top k.",
      },
      {
        type: "text",
        text: "Worked example 11.2. Five probes are searched against a gallery of 4 people. The true identity is ranked 1, 1, 2, 1 and 4.",
      },
      {
        type: "table",
        headers: ["Rank k", "Probes with true identity in top k", "Identification rate"],
        rows: [
          ["1", "3", "60%"],
          ["2", "4", "80%"],
          ["3", "4", "80%"],
          ["4", "5", "100%"],
        ],
        heading: "Table 11.4: Rank-k identification rates (Worked example 11.2)",
      },
      {
        type: "text",
        text: "The CMC curve never decreases and, in a closed set, reaches 100% at rank N. In open-set identification (some probes are not enrolled), the system must also say \"not in the database\", and performance is reported as FPIR (non-enrolled probes wrongly given a candidate) and FNIR (enrolled probes whose true identity is not returned above threshold), as NIST does (NIST FRTE 1:N).",
      },
      {
        type: "note",
        heading: "Explanation: A ranked candidate list and rank-k accuracy",
        text: "Imagine a gallery of four students. If the correct student appears first, the query is correct at rank 1 and also at ranks 2,3,4. If the correct student appears fourth, it counts only when k reaches 4. For ranks 1,1,2,1,4, rank-1=3/5=60%, rank-2=4/5=80%, rank-3=80%, rank-4=100%. The numerator counts probes, not candidates.",
        items: [
          "Closed-set identification assumes every probe has its true identity in the gallery. Open-set identification allows unknown people, so returning a candidate at all may be a false identification. FPIR and FNIR in that setting require clearly defined threshold and candidate-list policies. A top-ranked candidate is a lead, not certainty.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-63.png`,
        width: 1441,
        height: 542,
        alt: "A ranked candidate list and rank-k accuracy — original educational schematic or chart.",
        caption: "Supplementary figure 11.5 • A ranked candidate list and rank-k accuracy.",
      },
      {
        type: "bullets",
        heading: "11.6 How much testing is enough?",
        items: [
          "Rule of 3: if a test of N independent comparisons produces zero errors, the true error rate is below about 3/N with 95% confidence. Zero false matches in 3,000 impostor trials supports only FMR < 1 in 1,000, not \"zero\".",
          "Rule of 30: to state an error rate within about ±30% of its true value with 90% confidence, the test needs at least 30 errors. Measuring FMR ≈ 1 in 10,000 this way needs about 300,000 impostor comparisons.",
          "Comparisons are not fully independent (the same people appear many times), so tests need many different subjects, not just many comparisons.",
          "Always report the number of subjects, samples and comparisons, the threshold, and the dataset. A 1.8% EER from 15 people cannot be compared with figures from millions of comparisons.",
        ],
      },
      {
        type: "text",
        text: "Worked example 11.3. A vendor tests a face system with 500 impostor comparisons and sees no false matches. Rule of 3: FMR < 3/500 = 0.6% at 95% confidence. The vendor's claim of \"FMR = 1 in a million\" is not supported by this test.",
      },
      {
        type: "note",
        heading: "Explanation: Why zero observed errors does not mean zero risk",
        text: "If a coin-like rare event has never occurred during a small test, it may still occur tomorrow. The rule of 3 estimates an upper 95% confidence bound of about 3/N when zero errors occur in N independent trials. With 500 trials, 3/500=0.006=0.6%. That is an upper bound, not the measured error rate itself. To support a one-in-a-million bound with zero observed errors would require roughly three million independent trials.",
        items: [
          "The rule of 30 is a rough planning heuristic for a rare-event rate: 30 observed errors at a rate of 0.0001 requires around 30/0.0001=300,000 comparisons. Precision depends on assumptions and the chosen interval. Repeated comparisons involving the same few people are correlated, so report sample diversity, threshold, test conditions and uncertainty as well as a rate.",
        ],
      },
      {
        type: "note",
        heading: "Validation note: Confidence bounds and performance claims",
        text: "With zero errors in n independent Bernoulli trials, the exact one-sided 95% upper bound is 1 − 0.05^(1/n), approximately 3/n. For 10,000 comparisons the exact upper bound is about 0.02995%. This does not prove the true rate is below the bound with certainty. Correlated comparisons and unrepresentative subjects can undermine the interpretation.",
      },
      {
        type: "bullets",
        heading: "Summary",
        items: [
          "Ground truth labels every comparison as genuine or impostor; errors are counted against it.",
          "FMR and FNMR measure the matcher; FAR and FRR also include capture failures.",
          "EER is where FMR = FNMR; HTER averages the two at a fixed threshold.",
          "ROC, DET and CMC curves show performance across all thresholds or ranks.",
          "Small tests cannot prove very low error rates; use the rules of 3 and 30.",
        ],
      },
      {
        type: "bullets",
        heading: "Exercises for Lecture 11",
        items: [
          "Define ground truth and give two ways mislabelling could make a good system look bad.",
          "(Calc) A dataset has 50 subjects with 5 face images each. How many genuine and impostor pairs are there if every image is compared with every other once?",
          "(Calc) Using the scores in 11.3, compute FMR, FNMR and HTER at t = 45, 65 and 75.",
          "(Calc) Genuine: 0.95, 0.90, 0.86, 0.80, 0.74, 0.69, 0.62, 0.51. Impostor: 0.10, 0.22, 0.30, 0.38, 0.47, 0.55, 0.66, 0.71. Find the EER (approximately) and the threshold at which it occurs.",
          "(Calc) At a threshold, FMR = 0.5%, FNMR = 4% and FTA = 8%. Compute FAR and FRR.",
          "Plot the ROC curve from your answer to Exercise 4. Mark the EER point.",
          "(Calc) Six probes have true-identity ranks 2, 1, 1, 3, 1, 5 in a gallery of 5. Compute rank-1 to rank-5 accuracy and plot the CMC curve.",
          "(Calc) A fingerprint vendor reports zero false matches in 10,000 impostor comparisons. What FMR can be claimed with 95% confidence?",
          "Explain why an operational evaluation usually shows worse error rates than a technology evaluation of the same algorithm.",
          "(Lab) Using the genuine and impostor distances from Lecture 7, Exercise 10 (or iris Hamming distances), write a MATLAB script that plots score histograms, FMR/FNMR against threshold, and the ROC curve, and reports the EER.",
        ],
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────
  //  TOPIC 12 — DATA SECURITY AND INTEGRITY
  // ─────────────────────────────────────────────────────────────────
  {
    number: "12",
    title: "Data security and integrity",
    sections: [
      {
        type: "text",
        text: "A biometric system can be attacked at every stage from the sensor to the final yes/no, and because a stolen fingerprint or face cannot be replaced like a password, templates must be protected so that a breach does not compromise a person for life.",
      },
      {
        type: "text",
        text: "Objectives. Students should be able to: apply confidentiality, integrity and availability to biometric systems; map attacks to Ratha's eight attack points; explain presentation attacks, liveness detection and injection attacks; compute APCER and BPCER; state the requirements of template protection; explain cancelable biometrics and biometric cryptosystems; and list controls that keep biometric data and decisions trustworthy.",
      },
      {
        type: "table",
        headers: ["Goal", "Meaning for biometrics", "Example threat"],
        rows: [
          [
            "Confidentiality",
            "Templates and images are seen only by authorised parties",
            "Database breach exposes millions of fingerprints",
          ],
          [
            "Integrity",
            "Samples, templates, scores and decisions are not altered",
            "Insider swaps an impostor's template into a victim's record",
          ],
          [
            "Availability",
            "The system works when needed",
            "Kit failures on election day; server outage at banks",
          ],
          [
            "Authenticity / liveness",
            "The sample comes from a live person at the sensor now",
            "Silicone finger; deepfake video",
          ],
          [
            "Accountability",
            "Every action can be traced",
            "Unlogged template changes hide fraud",
          ],
        ],
        heading: "12.1 Security goals for biometric systems — Table 12.1: Security goals for biometric systems",
      },
      {
        type: "note",
        heading: "Explanation: Five things the system must protect",
        text: "Confidentiality means only authorised people can read sensitive data; integrity means the data and decisions remain correct and protected from unauthorised alteration; availability means authorised users can access the system when necessary. These are the CIA triad. Authenticity asks whether the evidence genuinely comes from the expected source, and accountability asks whether actions can be traced to responsible actors.",
        items: [
          "Imagine a university exam register. Keeping fingerprints private protects confidentiality; preventing a student record from being swapped protects integrity; providing a safe alternative during a power failure protects availability. A trusted capture path and audit logs help authenticate inputs and investigate problems. Encryption alone cannot solve every goal.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-64.png`,
        width: 1200,
        height: 342,
        alt: "Five things the system must protect — original educational schematic or chart.",
        caption: "Supplementary figure 12.1 • Five things the system must protect.",
      },
      {
        type: "text",
        heading: "12.2 Ratha's eight points of attack",
        text: "Ratha, Connell and Bolle (2001) identified eight places where a biometric system can be attacked (Ratha et al. 2001):",
      },
      {
        type: "table",
        headers: ["Point", "Where", "Attack", "Example", "Typical defence"],
        rows: [
          [
            "1",
            "Sensor",
            "Fake biometric (presentation attack)",
            "Gummy finger, printed photo, mask, recorded voice",
            "Liveness detection (PAD)",
          ],
          [
            "2",
            "Sensor → feature extractor",
            "Replay or injection of digital data",
            "Virtual camera feeding a deepfake video",
            "Device attestation, encrypted and signed channel",
          ],
          [
            "3",
            "Feature extractor",
            "Override with malware",
            "Trojan returns attacker-chosen features",
            "Trusted hardware, code signing",
          ],
          [
            "4",
            "Extractor → matcher",
            "Tamper with features in transit",
            "Altering minutiae over the network",
            "Encryption and message authentication",
          ],
          [
            "5",
            "Matcher",
            "Override with malware",
            "Forcing a high score",
            "Trusted execution environment",
          ],
          [
            "6",
            "Template database",
            "Steal, modify or insert templates",
            "Breach; insider adds own template to a victim's account",
            "Template protection, encryption, access control, audit",
          ],
          [
            "7",
            "Database → matcher",
            "Tamper with templates in transit",
            "Man-in-the-middle",
            "Encrypted, authenticated channel",
          ],
          [
            "8",
            "Decision",
            "Override the final result",
            "Malware flips \"reject\" to \"accept\"",
            "Secure decision path, signed results, logging",
          ],
        ],
        heading: "Table 12.2: Ratha's eight points of attack",
      },
      {
        type: "note",
        heading: "Explanation: Defending the complete biometric pipeline",
        text: "A biometric system has components and connections between them. Protecting the scanner alone is like locking the front door while leaving the back door open. The eight attack points in Table 12.2 identify the sensor, capture channel, feature extractor, feature channel, matcher, database, template channel and decision output.",
        items: [
          "Use layered defences: presentation attack detection at the sensor; authenticated communication on the links; trusted execution and code integrity for processing; protected templates and access controls for storage; authenticated decisions and logs at the output. The diagram maps defensive checkpoints; it is not an attack procedure. A security assessment should also include identity proofing, administrators, recovery and physical infrastructure.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-65.png`,
        width: 1200,
        height: 470,
        alt: "Defending the complete biometric pipeline — original educational schematic or chart.",
        caption: "Supplementary figure 12.2 • Defending the complete biometric pipeline.",
      },
      {
        type: "text",
        heading: "12.3 Presentation attacks and liveness detection",
        text: "A presentation attack is any presentation to the sensor intended to interfere with the system, such as a fake finger, a photo or a mask (ISO/IEC 30107). Presentation attack detection (PAD), often called liveness detection, tries to detect these automatically (Busch 2020).",
      },
      {
        type: "table",
        headers: ["Modality", "Example attacks", "Example liveness cues"],
        rows: [
          [
            "Fingerprint",
            "Gelatine, silicone or glue moulds; printed prints",
            "Sweat pores, skin conductivity, blood flow, finger deformation",
          ],
          [
            "Face",
            "Printed photo, screen replay, 3D mask, deepfake",
            "Blinking and head-turn challenges, 3D depth, skin texture, pulse from video",
          ],
          [
            "Iris",
            "Printed iris, cosmetic lens, glass eye",
            "Pupil reacting to light, NIR reflections, eye movement",
          ],
          [
            "Voice",
            "Recording, synthesis, voice conversion",
            "Random phrases, replay and synthesis detectors",
          ],
        ],
        heading: "Table 12.3: Presentation attacks and liveness cues by modality",
      },
      {
        type: "text",
        text: "PAD performance is measured with two rates defined in ISO/IEC 30107-3 (VU Security):",
      },
      {
        type: "bullets",
        items: [
          "APCER (attack presentation classification error rate): the fraction of attacks wrongly accepted as genuine.",
          "BPCER (bona fide presentation classification error rate): the fraction of genuine users wrongly rejected as attacks.",
        ],
      },
      {
        type: "text",
        text: "Worked example 12.1. A face PAD system is tested with 200 genuine presentations and 100 printed-photo attacks. It rejects 6 genuine users and accepts 4 photos. BPCER = 6/200 = 3%; APCER = 4/100 = 4%. Like FMR and FNMR, the two trade off as the PAD threshold changes.",
      },
      {
        type: "note",
        heading: "Explanation: Detecting an attack is not the same as matching a person",
        text: "PAD means presentation attack detection. A biometric matcher asks “does this sample resemble the reference?” PAD asks “does the presentation appear bona fide rather than an attack?” A genuine user may be incorrectly rejected by PAD, and an attack may be incorrectly classified as genuine. Depth, texture or other cues can support PAD, but no single cue is infallible.",
        items: [
          "The calculation uses two different denominators: APCER = attack presentations misclassified as bona fide / tested attack presentations; BPCER = bona fide presentations misclassified as attacks / tested bona fide presentations. In the manual's example, 4/100=4% APCER and 6/200=3% BPCER. In a formal evaluation, report attack species and handling of non-responses according to the applicable test protocol. PAD errors are different from identity-matching errors.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-66.png`,
        width: 1200,
        height: 255,
        alt: "Detecting an attack is not the same as matching a person — original educational schematic or chart.",
        caption: "Supplementary figure 12.3 • Detecting an attack is not the same as matching a person.",
      },
      {
        type: "note",
        heading: "Validation note: PAD is not identical to proof of liveness",
        text: "Presentation attack detection tests whether a capture appears to be an attack under defined conditions. It is not a universal proof of live presence. A bona fide sample can be rejected, a presentation attack can be accepted, and injected data can bypass the sensor. Report tested attack types and separate injection and PAD evaluations. NIST requires face PAD and recommends iris and fingerprint PAD for its authentication scope. [V1]",
      },
      {
        type: "text",
        heading: "12.4 Injection and deepfake attacks",
        text: "An injection attack bypasses the sensor entirely: synthetic or replayed data (for example, a deepfake video via a virtual camera or a hooked app) is fed straight into the pipeline (attack point 2). Security vendor iProov reported a 741% annual rise in injection attacks and a sharp rise on iOS devices in the second half of 2025 (Biometric Update, Apr 2026); such vendor figures vary widely, but the trend is clear. ISO/IEC 30107-3 testing does not cover injection, so a \"certified liveness\" badge does not prove resistance to it. Defences include checking the device and camera are genuine (attestation), detecting virtual cameras and emulators, encrypting and signing the camera stream, and deepfake detectors. Nigeria's CBN now requires banks and payment service providers to perform real-time liveness checks (Legit.ng, Sep 2026).",
      },
      {
        type: "note",
        heading: "Explanation: Why protecting the camera path is important",
        text: "A presentation attack occurs in front of a sensor; an injection attack supplies untrusted digital data downstream of the sensor. A liveness result by itself does not prove that the input came from a trusted camera. This distinction explains why a security assessment must cover both capture and the communication path.",
        items: [
          "Defensive design uses device attestation (evidence about the device's state or identity), authenticated channels, integrity checks and secure processing alongside PAD. The vendor statistics and banking requirements in the original manual are dated claims; consult the issuing regulator and test documentation before relying on them operationally. No single badge or detector guarantees protection against every synthetic input.",
        ],
      },
      {
        type: "text",
        heading: "12.5 Why templates need special protection",
        text: "A password can be changed after a breach; a person has only ten fingers, two irises and one face. A stolen template can also be used to rebuild a fake finger or face, turning a database breach (point 6) into a presentation attack (point 1) (Jain, Nandakumar & Nagar 2008). An ideal template protection scheme meets four requirements:",
      },
      {
        type: "table",
        headers: ["Requirement", "Meaning"],
        rows: [
          [
            "Diversity (unlinkability)",
            "Templates from the same person in different systems (bank, hospital) cannot be matched to each other",
          ],
          [
            "Revocability (cancelability)",
            "A compromised template can be cancelled and a new one issued from the same biometric",
          ],
          [
            "Security (irreversibility)",
            "The original biometric cannot feasibly be recovered from the stored template",
          ],
          ["Performance", "Protection does not significantly reduce accuracy"],
        ],
        heading: "Table 12.4: Requirements for template protection",
      },
      {
        type: "note",
        heading: "Explanation: Why a template is not a disposable password",
        text: "A person can replace a compromised PIN, but cannot simply obtain a new iris. A protected biometric representation should ideally be unlinkable across services, revocable when compromised, hard to reverse and still accurate enough for the task. Unlinkability means a bank and a university should not be able to connect records simply because they hold protected versions of the same trait.",
        items: [
          "Revocability means issuing a new protected reference, not changing the actual fingerprint. Irreversibility is a security goal that must be evaluated; it is not guaranteed simply because data are transformed or encrypted. Evaluate both recognition error rates and privacy/security properties.",
        ],
      },
      {
        type: "table",
        headers: ["Family", "How it works", "Examples"],
        rows: [
          [
            "Cancelable biometrics (feature transformation)",
            "Apply a secret, repeatable transform to the features; store only the transformed template; issue a new transform if it leaks",
            "BioHashing (salting with a user key); Ratha's non-invertible transforms of minutiae",
          ],
          [
            "Biometric cryptosystems (helper data)",
            "Bind a cryptographic key to the biometric; a close enough sample releases the key",
            "Fuzzy commitment, fuzzy vault",
          ],
          [
            "Encryption with secure matching",
            "Templates stay encrypted; some schemes compute distances without decrypting (homomorphic encryption)",
            "Privacy-preserving matching",
          ],
          [
            "On-device matching",
            "Template never leaves secure hardware on the phone or card",
            "Phone unlock; FIDO passkeys; match-on-card",
          ],
        ],
        heading: "12.6 Template protection methods — Table 12.5: Template protection methods",
      },
      {
        type: "text",
        text: "Worked example 12.2 (cancelable transform, toy). A 6-bit feature code 1 0 1 1 0 0 is transformed by a secret permutation key that reorders the bits as positions (4, 1, 6, 2, 5, 3). Stored template: bit4, bit1, bit6, bit2, bit5, bit3 = 1 1 0 0 0 1. A fresh sample is transformed with the same key and compared, so matching still works. If the stored template leaks, the bank issues a new key, say (2, 5, 1, 6, 3, 4), giving 0 0 1 0 1 1: a different template from the same finger, and the old one no longer matches. Different keys for the bank and the hospital also stop cross-linking. (A real scheme uses much longer codes and non-invertible transforms, because a permutation is reversible if the key is stolen.)",
      },
      {
        type: "text",
        text: "Worked example 12.3 (fuzzy commitment, toy). At enrolment, a 6-bit iris code b = 1 0 1 1 0 1 is XORed with a codeword c = 1 1 1 0 0 0 from an error-correcting code that can fix one bit error. Store h = b ⊕ c = 0 1 0 1 0 1 and a hash of c, but not b or c. At verification a fresh code b′ = 1 0 1 1 1 1 (one bit different) gives h ⊕ b′ = 1 1 1 0 1 0, which is c with one error; the decoder corrects it back to 1 1 1 0 0 0, its hash matches, so access is granted. An impostor's code with many differences decodes to a different codeword and fails. The stored data reveals neither the iris code nor the key.",
      },
      {
        type: "note",
        heading: "Explanation: How template protection keeps matching possible",
        text: "Cancelable biometrics transforms a feature representation in a repeatable way; a replacement transform can produce a new reference if the old one is compromised. The manual's bit-permutation example illustrates repeatability but is reversible with the key and is not a real secure scheme. Real designs need evidence of irreversibility, unlinkability and recognition accuracy.",
        items: [
          "Biometric cryptosystems combine helper data and error correction because a fresh biometric sample is rarely bit-for-bit identical. XOR has the property (b XOR c) XOR b=c. If b changes by one bit, the recovered word differs from c by one bit, and an appropriate decoder can correct it. The hash of the recovered codeword is checked. The six-bit example is illustrative: actual helper data can leak information and a real system must analyse entropy, leakage and resistance to guessing. A simple hash of a noisy fingerprint is not enough for approximate matching.",
          "Encryption at rest protects data stored on disk; encryption in transit protects communication. Some secure computation methods allow matching without revealing raw inputs to the comparing party, depending on their threat model. On-device matching limits the exposure of the reference but still needs secure hardware, updates and account recovery.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-67.png`,
        width: 1200,
        height: 320,
        alt: "How template protection keeps matching possible — original educational schematic or chart.",
        caption: "Supplementary figure 12.6 • How template protection keeps matching possible.",
      },
      {
        type: "note",
        heading: "Validation note: Template protection and toy examples",
        text: "The permutation example is reversible if the key is known and preserves information about the original code. Different permutations do not by themselves guarantee unlinkability. The fuzzy commitment example demonstrates error correction, but helper data can reveal information and a short codeword hash can be guessed. Actual security depends on entropy, code design, cryptographic assumptions and independent evaluation. In Exercise 7, two changed bits exceed the guaranteed one-bit correction capability; recovery of the original codeword is not guaranteed, and the stored hash check is needed to reject a miscorrection.",
      },
      {
        type: "bullets",
        heading: "12.7 Controls for data security and integrity",
        items: [
          "Encrypt templates and images at rest (in the database) and in transit (TLS or equivalent).",
          "Sign and hash records so any change is detectable; sign decisions sent to the application.",
          "Least privilege access control for operators and administrators; two-person approval for template changes.",
          "Tamper-evident audit logs of every enrolment, match, update and deletion.",
          "Secure hardware: secure elements, trusted execution environments and match-on-card keep templates and matching away from ordinary software.",
          "Liveness and injection detection at capture.",
          "Rate limiting and lock-out after repeated failures, to stop brute-force and hill-climbing attacks (where an attacker repeatedly adjusts a fake sample to raise the score).",
          "Data minimisation: collect only the traits needed; delete raw images when not required.",
          "Backups and resilience for availability; tested incident response plans.",
        ],
      },
      {
        type: "note",
        heading: "Explanation: Building defence in layers",
        text: "Start with the data and actors: who can enrol, read, change or delete references? Apply least privilege, meaning each role receives only the permissions necessary. Authenticated encryption protects confidentiality and integrity; a bare unkeyed hash can detect accidental changes but cannot alone authenticate a record against an attacker who can replace the hash. Signed or authenticated records need trusted keys.",
        items: [
          "Keep tamper-evident audit logs, limit retries, check capture quality and liveness, and plan tested backups and recovery. At a university, separate enrolment operators from administrators approving template changes; log exceptions and provide a controlled manual attendance route. Test all layers on authorised or synthetic data, not live systems without permission.",
        ],
      },
      {
        type: "bullets",
        heading: "Summary",
        items: [
          "Confidentiality, integrity, availability, liveness and accountability all apply to biometric systems.",
          "Ratha's eight points cover attacks from the sensor to the decision.",
          "PAD detects fake samples (measured by APCER and BPCER); injection attacks need extra device and channel protection.",
          "Templates cannot be replaced like passwords, so they must be unlinkable, revocable and irreversible; cancelable biometrics, cryptosystems, encryption and on-device matching achieve this.",
        ],
      },
      {
        type: "bullets",
        heading: "Exercises for Lecture 12",
        items: [
          "Map each attack to a Ratha point: (a) a silicone fingerprint; (b) a deepfake fed through a virtual webcam; (c) an insider editing the template database; (d) malware that changes \"reject\" to \"accept\"; (e) sniffing templates on the network.",
          "(Calc) A fingerprint PAD system rejects 3 of 150 genuine users and accepts 9 of 60 gelatine fingers. Compute BPCER and APCER.",
          "Explain why a product that passed ISO/IEC 30107-3 testing may still be vulnerable to injection attacks.",
          "Explain how a stolen fingerprint template can lead to a presentation attack.",
          "State the four requirements of template protection, with a Nigerian example of why diversity matters.",
          "(Calc) Using Worked example 12.2, transform the code 0 1 1 0 1 0 with the key (4, 1, 6, 2, 5, 3) and with (2, 5, 1, 6, 3, 4).",
          "(Calc) Using Worked example 12.3, what is h ⊕ b′ if b′ = 0 0 1 1 0 0 (two bits different from b)? Can the decoder recover c?",
          "Why is on-device matching (as in passkeys) considered privacy-friendly?",
          "Design five security controls for a university's fingerprint exam-attendance database, and say which attack point each defends.",
          "Explain a hill-climbing attack and one way to defend against it.",
        ],
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────
  //  TOPIC 13 — PRIVACY, SECURITY STRENGTH, AND BIOMETRICS VERSUS PASSWORDS AND SMART CARDS
  // ─────────────────────────────────────────────────────────────────
  {
    number: "13",
    title: "Privacy, security strength, and biometrics versus passwords and smart cards",
    sections: [
      {
        type: "text",
        text: "No single authentication method is best: passwords are secret but weak, smart cards are strong but can be lost, and biometrics are convenient but permanent and privacy-sensitive, so strong systems combine them and protect biometric data as sensitive personal data under the law.",
      },
      {
        type: "text",
        text: "Objectives. Students should be able to: compare biometrics, passwords and smart cards on security strength, usability, cost and privacy; estimate guessing resistance; explain how factors combine in multi-factor authentication; identify the main privacy risks of biometrics; summarise how the Nigeria Data Protection Act 2023 and other laws treat biometric data; and apply privacy-by-design principles.",
      },
      {
        type: "text",
        heading: "13.1 Passwords and PINs",
        text: "A password or PIN is a secret shared between user and system. Its strength depends on how many possibilities an attacker must try:",
      },
      {
        type: "bullets",
        items: [
          "A 4-digit PIN has 10⁴ = 10,000 possibilities, so one random guess succeeds with probability 1/10,000.",
          "An 8-character password from 62 symbols (a–z, A–Z, 0–9) has 62⁸ ≈ 2.2 × 10¹⁴ possibilities if chosen at random. Real users choose predictable passwords (names, birthdays, \"123456\"), so actual strength is far lower.",
        ],
      },
      {
        type: "text",
        text: "Strengths: cheap, easy to change after a breach, nothing to carry. Weaknesses: forgotten, written down, shared, reused across sites, phished and guessed. Password resets are a large share of help-desk calls (Jain et al. 2004).",
      },
      {
        type: "note",
        heading: "Explanation: Counting password and PIN possibilities",
        text: "A four-digit PIN has ten choices for each position, including 0. Multiplication gives 10×10×10×10=10,000 possible PINs if leading zero is allowed. The chance of one uniformly random guess is 1/10,000=0.0001=0.01%. With six digits there are 10⁶=1,000,000 combinations. An eight-character password from 62 symbols has 62 choices at each of eight positions, giving 62⁸ possible strings only if the stated choices are allowed independently.",
        items: [
          "Humans often choose predictable strings, so the actual distribution is not uniform. Long, unique passwords or passphrases, a password manager and an additional authentication factor help. Passwords should be verified using appropriately salted, slow password-hashing methods rather than stored in readable form.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-68.png`,
        width: 1200,
        height: 335,
        alt: "Counting password and PIN possibilities — original educational schematic or chart.",
        caption: "Supplementary figure 13.1 • Counting password and PIN possibilities.",
      },
      {
        type: "text",
        heading: "13.2 Smart cards and tokens",
        text: "A smart card contains a microchip with its own processor and secure memory. It can store keys, certificates and biometric templates, and perform cryptography inside the chip so secrets never leave it. Examples: chip-and-PIN ATM cards, SIM cards, e-passports, staff ID cards, contactless (NFC) cards. A smart card proves possession; combined with a PIN it gives two factors.",
      },
      {
        type: "text",
        text: "Strengths: very hard to clone; strong cryptography; works offline; can hold a biometric template for match-on-card. Weaknesses: can be lost, stolen or lent; cost of cards and readers; does not prove the holder is the owner unless combined with a PIN or biometric.",
      },
      {
        type: "note",
        heading: "Explanation: Why a smart card is more than plastic",
        text: "A smart card contains a small computing chip that can hold cryptographic secrets and perform authorised operations. In a challenge-response design, a verifier sends a challenge and checks the chip's response rather than asking for its private key. A possession factor proves access to an authenticator, not necessarily the true person's identity.",
        items: [
          "A PIN can unlock a card's protected function, or a biometric can verify the holder. If a card is lost, it can be revoked and replaced. Do not assume every card is equally secure: chip design, key protection, verification policy and recovery all affect the result.",
        ],
      },
      {
        type: "text",
        heading: "13.3 Biometrics as an authenticator",
        text: "For a biometric verification system, an impostor's chance of being accepted on one attempt is the FMR. At FMR = 0.001% (1 in 100,000), a random attacker needs about 100,000 attempts on average, comparable to guessing a random 5-digit PIN (Jain et al. 2004). But this comparison assumes a random impostor. A targeted attacker can lift a fingerprint from a glass or use a photo from social media, which a random-guessing model ignores. That is why liveness detection matters and why biometric strength cannot be judged by FMR alone.",
      },
      {
        type: "text",
        text: "Worked example 13.1. Compare the chance that an attacker succeeds within 5 attempts:",
      },
      {
        type: "bullets",
        items: [
          "Random 4-digit PIN (no lock-out, attacker avoids repeats): 5 ÷ 10,000 = 0.05%.",
          "Fingerprint with FMR = 1 in 10,000 (random impostor): 1 − (1 − 0.0001)⁵ ≈ 0.05%.",
          "Fingerprint with FMR = 1 in 10,000 against an attacker holding a good gelatine copy and a sensor without PAD: success is likely on the first try. Security depends on liveness detection, not FMR.",
        ],
      },
      {
        type: "note",
        heading: "Explanation: Why random guessing and targeted attacks are different",
        text: "If a random non-mated comparison has FMR 0.001%, divide by 100 to get 0.00001, or one in 100,000. This is a measured or assumed probability under a specified test, not a secret length. Under independent random attempts the expected number to first success is 1/p, but this is an average, not a guarantee.",
        items: [
          "For a uniform 4-digit PIN with five distinct guesses, chance=5/10,000=0.05%. The independent random comparison model gives 1−(1−0.0001)⁵≈0.05%. These values say nothing about targeted presentation or injection attacks, which need their own testing. Good security combines possession, secure capture, retry limits and recovery policies.",
        ],
      },
      {
        type: "table",
        headers: ["Criterion", "Password / PIN", "Smart card / token", "Biometric"],
        rows: [
          ["Factor", "Something you know", "Something you have", "Something you are"],
          ["Can be forgotten or lost", "Forgotten", "Lost or stolen", "Neither"],
          ["Can be shared or lent", "Yes", "Yes", "Not easily"],
          ["Can be changed after compromise", "Yes, easily", "Yes, reissue the card", "No"],
          [
            "Secret?",
            "Yes",
            "Keys inside the chip are secret",
            "No: faces and prints are exposed",
          ],
          [
            "Error type",
            "Exact match: no false accepts for wrong passwords",
            "Exact cryptographic check",
            "Probabilistic: FMR and FNMR",
          ],
          ["Supports negative recognition (stop duplicates)", "No", "No", "Yes"],
          [
            "Typical attacks",
            "Guessing, phishing, reuse, keylogging",
            "Theft, cloning of weak cards, relay",
            "Spoofing, injection, template theft",
          ],
          ["Cost", "Very low", "Card + reader", "Sensor + software"],
          ["Privacy risk", "Low", "Low to medium", "High (sensitive, permanent, linkable)"],
          ["Convenience", "Low (remember many)", "Medium (carry it)", "High"],
        ],
        heading: "13.4 Comparison of the three approaches — Table 13.1: Passwords, smart cards and biometrics compared",
      },
      {
        type: "text",
        text: "Combining factors. Multi-factor authentication requires two or more independent factors. Typical combinations: ATM card + PIN; phone (possession) + fingerprint or face (unlocks a key stored on the phone); smart ID card with match-on-card fingerprint; password + one-time code. NIST guidance treats biometrics as acceptable only as part of MFA bound to a physical authenticator, with an FMR of 1 in 1,000 or better (SP 800-63B summary). An attacker must defeat each factor independently, so the combined success chance is roughly the product of the individual chances.",
      },
      {
        type: "text",
        text: "Worked example 13.2. An attacker has a 1 in 100 chance of stealing a user's card and a 1 in 10,000 chance of passing the fingerprint check. Requiring both: 1/100 × 1/10,000 = 1 in 1,000,000 (assuming the two attacks are independent).",
      },
      {
        type: "note",
        heading: "Explanation: Why combining independent factors helps",
        text: "Something you know, something you have and something you are are different factor categories. Two passwords are still one category. A device with a protected private key plus local biometric verification can combine possession with user verification. The server may receive cryptographic evidence instead of a biometric sample.",
        items: [
          "The manual's example assumes independent events: a 1/100 probability of obtaining a card and 1/10,000 probability of passing the fingerprint check. The chance of both=1/(100×10,000)=1/1,000,000, or 0.0001%. Dependence changes the calculation; for example, compromised recovery may defeat both checks. MFA is only as strong as its enrolment and recovery policies.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-69.png`,
        width: 1200,
        height: 320,
        alt: "Why combining independent factors helps — original educational schematic or chart.",
        caption: "Supplementary figure 13.4 • Why combining independent factors helps.",
      },
      {
        type: "note",
        heading: "Validation note: Updated NIST biometric authentication requirements",
        text: "The 1-in-1,000 FMR statement above is historical SP 800-63B guidance. The current SP 800-63B-4 requires FMR at most 1 in 10,000 (0.01%) across relevant demographic groups under zero-effort impostor test conditions and recommends FNMR below 5%. It requires biometric use with a physical authenticator and a non-biometric alternative. This is a defined US digital identity standard, not a blanket Nigerian statutory rule. MFA factors may have dependent failure modes; multiply attack probabilities only under the stated independence assumption. [V1]",
      },
      {
        type: "table",
        headers: ["Issue", "Explanation", "Example"],
        rows: [
          [
            "Permanence of breaches",
            "A leaked fingerprint or face cannot be changed",
            "Large government fingerprint breaches abroad affected millions of records",
          ],
          [
            "Function creep",
            "Data collected for one purpose is reused for others",
            "NIN began as an identity number and became required for SIM cards, bank accounts and, under the NIMC Act 2026, for all citizens",
          ],
          [
            "Linkability and tracking",
            "The same trait links a person's records across databases",
            "Matching a bank's face images with CCTV footage",
          ],
          [
            "Covert collection and surveillance",
            "Faces, voices and gait can be captured without knowledge or consent",
            "Public-space face recognition",
          ],
          [
            "Extra information revealed",
            "Samples can reveal health, age, sex or ethnicity",
            "Retina images show diabetes; DNA shows family links",
          ],
          [
            "Exclusion",
            "People who cannot enrol lose access to services",
            "Worn fingerprints; people not yet enrolled for NIN",
          ],
          [
            "Bias",
            "Error rates differ between demographic groups in some algorithms",
            "NIST found higher false positive rates for some groups in many face algorithms",
          ],
          [
            "Meaningful consent",
            "\"Consent\" is not free if a service is essential",
            "Account opening requiring BVN/NIN",
          ],
        ],
        heading: "13.5 Privacy issues in biometrics — Table 13.2: Privacy issues in biometrics",
      },
      {
        type: "text",
        text: "NIST's 2019 demographic study tested 189 face algorithms from 99 developers. Many showed higher false positive rates for some demographic groups, but not all algorithms did, and algorithms developed in Asia showed no large Asian/Caucasian gap, pointing to training data as a cause (ASIS summary; NIST). Face systems used in Nigeria should therefore be tested on local populations and lighting conditions.",
      },
      {
        type: "note",
        heading: "Explanation: Privacy problems in everyday life",
        text: "Privacy is not simply keeping a database secret. It includes whether data were collected for a legitimate purpose, whether people know how they will be used, whether data are shared unnecessarily and whether people have fair access to services. Function creep means information collected for one purpose is later reused for another; linkability connects records about the same person across systems.",
        items: [
          "Imagine a fingerprint collected for exam attendance being reused for unrelated tracking without appropriate justification. Even if no external hacker reads the data, the new use creates a privacy concern. Bias and exclusion also matter: test error rates across appropriate groups with sufficient samples, offer safe alternatives and investigate unequal outcomes without treating a demographic label as a cause by itself.",
        ],
      },
      {
        type: "text",
        heading: "13.6 The law",
        text: "Nigeria Data Protection Act 2023. Section 30 lists genetic and biometric data, where used to uniquely identify a person, as sensitive personal data. Processing it is prohibited unless a condition applies, such as the data subject's consent or a substantial public interest grounded in law. High-risk processing needs a data protection impact assessment (DPIA). The regulator is the Nigeria Data Protection Commission (NDPC). Penalties for data controllers of major importance reach the higher of ₦10 million or 2% of annual gross revenue (Future of Privacy Forum). Data subjects can also seek remedies in court.",
      },
      {
        type: "text",
        text: "Other relevant law.",
      },
      {
        type: "bullets",
        items: [
          "NIMC Act 2026 (signed 26 June 2026) makes NIN compulsory for all citizens (TechEconomy).",
          "CBN rules: BVN or NIN required for bank accounts (circular of December 2023); in 2026, BVN enrolment restricted to adults from 1 May 2026 and real-time liveness checks required (Legit.ng, Sep 2026).",
          "EU GDPR treats biometric data for unique identification as special-category data, much like NDPA s.30.",
          "EU AI Act: since 2 February 2025 it bans, among other things, real-time remote biometric identification in public spaces for law enforcement (with narrow exceptions), biometric categorisation to infer sensitive traits, untargeted scraping of face images, and emotion recognition at work and in schools; fines reach €35 million or 7% of global turnover (Lewis Silkin). This matters to Nigerian firms selling to Europe.",
        ],
      },
      {
        type: "text",
        text: "This is a summary for teaching, not legal advice; check the Act's text for exact section wording.",
      },
      {
        type: "note",
        heading: "Explanation: Understanding the legal ideas in the manual",
        text: "The original discusses sensitive personal data, lawful processing conditions, impact assessments and regulatory oversight. A lawful basis is the reason permitted under applicable law for processing data; it is not the same as obtaining a signature on a form. A data protection impact assessment (DPIA) examines why processing is needed, what risks it creates and how those risks will be reduced before high-risk deployment.",
        items: [
          "For a school biometric system, document the purpose, access restrictions, retention period, student rights, alternatives and the consequences of a breach. The original legal citations and dated regulatory claims are retained as supplied; this supplement explains principles rather than independently updating the law. Verify the current official legislation, regulator guidance and applicable conditions before implementing a real system.",
        ],
      },
      {
        type: "note",
        heading: "Validation note: Nigerian legal and banking references",
        text: "NDPA 2023 section 65 defines sensitive personal data, including biometric data used for unique identification; section 30 sets conditions for processing it, and section 28 addresses high-risk processing impact assessments. A photograph is not automatically sensitive biometric data solely because it contains a face. Check the intended processing purpose and applicable lawful conditions. [V7]",
        items: [
          "CBN distinguishes account tiers: under the December 2023 circular, Tier 1 individual accounts/wallets require either BVN or NIN, while Tiers 2 and 3 require both. The CBN’s 12 March 2026 BVN amendment establishes age 18+ from 1 May 2026. Its separate instant-payments guidance strengthens identity checks for online account opening and reactivation, effective 1 July 2026; contemporary reporting describes liveness checks and real-time BVN/NIN validation. Do not treat this as a universal liveness requirement for every banking transaction. [V8–V10]",
          "NIMC’s announcement confirms the NIMC Act 2026 signing on 26 June 2026. The announcement is not a substitute for reading the enacted law for exact obligations. [V11]",
        ],
      },
      {
        type: "bullets",
        heading: "13.7 Privacy by design for biometric systems",
        items: [
          "Purpose limitation: define and document exactly why biometrics are needed; do not reuse data for other purposes.",
          "Necessity: use biometrics only where a password or card is not enough.",
          "Data minimisation: capture the fewest traits needed; keep templates, not raw images, where possible.",
          "Decentralise: prefer on-device or on-card storage and matching for verification.",
          "Protect templates: encryption, cancelable or cryptosystem methods (Lecture 12).",
          "Retention limits: delete data when no longer needed.",
          "Transparency and consent: tell users what is collected, why, for how long and who sees it; offer alternatives where possible.",
          "DPIA and testing: assess risks before deployment; test for bias on the local population.",
          "Accountability: audit logs, access control, breach notification procedures.",
        ],
      },
      {
        type: "note",
        heading: "Explanation: Privacy by design means preventing problems early",
        text: "Start with the purpose, not the sensor. Ask whether a less intrusive method could work. Collect only necessary data, limit who can see it, avoid unnecessary central storage, protect templates and delete data when no longer needed. Explain the policy to users in accessible language, and plan for access, correction, complaints and safe alternatives.",
        items: [
          "Example: an exam attendance system may need an attendance result and a limited audit record, not a permanent collection of facial photographs. Local verification may avoid sending raw samples to a central server. A DPIA can help identify residual risks. Privacy by design is a continuous process from planning through deletion, not a box checked after deployment.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-70.png`,
        width: 1200,
        height: 320,
        alt: "Privacy by design means preventing problems early — original educational schematic or chart.",
        caption: "Supplementary figure 13.7 • Privacy by design means preventing problems early.",
      },
      {
        type: "bullets",
        heading: "Summary",
        items: [
          "Passwords are secret and changeable but weak in practice; smart cards are strong but can be lost; biometrics are convenient but permanent and not secret.",
          "FMR measures resistance to random impostors only; targeted spoofing must be handled by liveness detection.",
          "Combining factors multiplies the attacker's difficulty.",
          "Biometric data is sensitive personal data under NDPA 2023 s.30; privacy risks include breaches, function creep, tracking, exclusion and bias.",
          "Privacy by design reduces these risks.",
        ],
      },
      {
        type: "bullets",
        heading: "Exercises for Lecture 13",
        items: [
          "Compare passwords, smart cards and biometrics on five criteria of your choice in a table.",
          "(Calc) How many possibilities does a 6-digit PIN have? What FMR gives a random impostor the same chance of success in one attempt?",
          "(Calc) An attacker has a 1 in 50 chance of obtaining a user's password and a 1 in 1,000 chance of passing face verification. What is the chance of defeating both, assuming independence? Why might the events not be independent?",
          "Why is FMR alone a misleading measure of biometric security against a determined attacker?",
          "Explain how a smart card with match-on-card fingerprint verification protects privacy better than a central fingerprint database.",
          "Define function creep and discuss whether linking NIN to SIM cards and bank accounts is justified. Consider security benefits, consent and exclusion.",
          "Under NDPA 2023, when is a photograph sensitive personal data? Name two lawful bases for processing biometric data.",
          "A Nigerian university plans face recognition for lecture attendance. Apply the nine privacy-by-design steps and list three risks it must address.",
          "Summarise NIST's main demographic findings and explain why they matter for face systems deployed in Nigeria.",
          "Which EU AI Act prohibitions would affect a Nigerian start-up selling CCTV face recognition to European retailers?",
        ],
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────
  //  TOPIC 14 — APPLICATIONS, FUTURE TRENDS AND CHALLENGING ISSUES
  // ─────────────────────────────────────────────────────────────────
  {
    number: "14",
    title: "Applications, future trends and challenging issues",
    sections: [
      {
        type: "text",
        text: "Biometrics now underpins Nigeria's national identity, banking and elections, and worldwide it is moving to passwordless phones and contactless capture, while deepfakes, bias, privacy and very large databases remain the hardest open problems.",
      },
      {
        type: "text",
        text: "Objectives. Students should be able to: describe the main application areas of biometrics with examples; describe Nigeria's major biometric systems and their figures; explain current trends; and analyse the challenging issues facing biometric systems.",
      },
      {
        type: "table",
        headers: ["Area", "Typical traits", "Mode", "Example"],
        rows: [
          [
            "National identity",
            "Ten fingers, face, iris",
            "1:N de-duplication at enrolment; 1:1 later",
            "NIMC NIN; India's Aadhaar",
          ],
          [
            "Border control and travel",
            "Face, fingerprint",
            "1:1 against passport chip; watch-list 1:N",
            "E-passports (ICAO 9303); automated border gates",
          ],
          [
            "Law enforcement and forensics",
            "Fingerprint, palm, face, iris, DNA",
            "1:N, latent searches",
            "FBI NGI; police AFIS",
          ],
          [
            "Banking and fintech",
            "Fingerprint, face (selfie), voice",
            "1:1 KYC and transaction approval",
            "BVN; selfie-to-NIN matching during account opening",
          ],
          [
            "Mobile devices",
            "Fingerprint, face",
            "1:1 on device",
            "Phone unlock; mobile banking apps; passkeys",
          ],
          ["Elections", "Fingerprint, face", "1:1 at the polling unit", "INEC BVAS"],
          [
            "Workplace and education",
            "Fingerprint, face, hand geometry",
            "1:1 or small 1:N",
            "Staff attendance; exam-hall verification",
          ],
          [
            "Healthcare",
            "Fingerprint, palm vein, face",
            "1:1 or 1:N",
            "Patient identification; preventing duplicate records",
          ],
          [
            "Social welfare and humanitarian aid",
            "Fingerprint, iris",
            "1:N de-duplication",
            "Removing ghost beneficiaries; refugee registration",
          ],
          ["Telecoms", "Via NIN", "Linking SIMs to verified identities", "SIM–NIN linkage"],
        ],
        heading: "14.1 Application areas — Table 14.1: Application areas of biometrics",
      },
      {
        type: "text",
        text: "The FBI's NGI shows the scale of modern systems: about 88.6 million civil and 88.6 million criminal fingerprint records, plus face, iris and palm records, and 76% of its ten-print submissions in FY2026 were civil (employment and licensing) checks rather than criminal ones (FBI NGI fact sheet).",
      },
      {
        type: "note",
        heading: "Explanation: Choosing a biometric for the job",
        text: "Different applications ask different questions. A border gate may compare a traveller with a claimed passport (1:1), while a duplicate-beneficiary check searches a gallery (1:N). A phone may keep the reference locally, while a national identity programme needs a broader search capability. The most accurate laboratory method may still be unsuitable if it is slow, expensive or excludes users.",
        items: [
          "For a hospital patient register, verification against a claimed patient record can help avoid record mix-ups; an unidentified patient search may require identification and strict review. In every setting the system should distinguish a candidate match from final legal or clinical identity decisions. Evaluate accuracy, privacy, security, accessibility, cost and recovery together.",
        ],
      },
      {
        type: "table",
        headers: ["System", "Agency", "Biometric role", "Latest figure (date)"],
        rows: [
          [
            "National Identification Number (NIN)",
            "NIMC",
            "Foundational ID; 1:N de-duplication at enrolment",
            "137,371,080 enrolled (about 12 July 2026) (TechEconomy)",
          ],
          [
            "Bank Verification Number (BVN)",
            "CBN / NIBSS",
            "One verified identity per customer across all banks",
            "70,347,047 (28 September 2026) (Legit.ng)",
          ],
          [
            "Bimodal Voter Accreditation System (BVAS)",
            "INEC",
            "Fingerprint verification with face fallback",
            "First used in a general election on 25 February 2023 (Channels TV)",
          ],
          [
            "SIM–NIN linkage",
            "NCC",
            "Ties mobile lines to the biometric NIN",
            "Over 153 million lines linked (August 2024) (BusinessDay)",
          ],
        ],
        heading: "14.2 Biometrics in Nigeria — Table 14.2: Major biometric systems in Nigeria",
      },
      {
        type: "text",
        text: "These figures come from Nigerian press reports quoting the agencies; check the agencies' own releases for the latest numbers. Three teaching points follow:",
      },
      {
        type: "bullets",
        items: [
          "NIN is becoming the foundational identity. At about 137 million, NIN is roughly double BVN (about 70 million), which covers only banked adults. The NIMC Act 2026 makes NIN compulsory for all citizens and targets complete enrolment by the end of 2026.",
          "BVAS shows multimodal design in practice. Fingerprint failure to acquire is common among manual workers, so face recognition is the fallback (Lecture 8).",
          "The process is often the weakest link. De-duplication at enrolment does not stop misuse at later linkage points run by agents and vendors, as the SIM–NIN exercise showed.",
        ],
      },
      {
        type: "note",
        heading: "Explanation: How Nigeria's identity systems relate",
        text: "NIN is an identifier linked to the national identity system; BVN is an identifier used in banking identity processes; BVAS is a voter accreditation system; SIM–NIN linkage associates a mobile subscription with an identity record. These are different purposes, not four interchangeable biometric databases. De-duplication checks whether a new enrollee already exists; later verification checks an identity claim. Linkage errors can occur even if the original biometric match was accurate.",
        items: [
          "The original figures carry dates, and counts refer to different populations or units (people, customers or linked lines). Do not compare them as though they measured the same thing or treat them as current counts without checking the issuing agencies. Examples here illustrate the roles described by the manual, not verified current enrolment statistics.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-71.png`,
        width: 1200,
        height: 375,
        alt: "How Nigeria's identity systems relate — original educational schematic or chart.",
        caption: "Supplementary figure 14.2 • How Nigeria's identity systems relate.",
      },
      {
        type: "note",
        heading: "Validation note: Source status of historical Nigerian figures",
        text: "The NIN count of 137,371,080 is reported by TechEconomy from NIMC in July 2026. The BVN count of 70,347,047 as at 28 September 2026 is corroborated in reporting quoting NIBSS. These are dated secondary-source figures, not independently downloaded agency datasets. The BVAS and SIM–NIN figures in the original table were retained; their original source claims were not independently verified in this revision. [V12–V13]",
      },
      {
        type: "bullets",
        heading: "14.3 Future trends",
        items: [
          "Passwordless authentication. FIDO passkeys use on-device biometrics to unlock a cryptographic key; the server never sees the biometric. The FIDO Alliance reported more than 3 billion passkeys in use by October 2025 (Mobile ID World).",
          "Contactless biometrics. Touchless fingerprints captured by phone cameras, face and iris at a distance, and walk-through border gates.",
          "Deep learning everywhere. Deep embeddings dominate face, voice and increasingly fingerprint and iris recognition, and power liveness detection.",
          "The deepfake arms race. Synthetic faces and voices and injection attacks are driving new defences: device attestation, injection detection and real-time liveness checks, now required of Nigerian banks by the CBN.",
          "Continuous and behavioural authentication. Typing, touch, swipe and walking patterns check identity throughout a session, not just at login.",
          "Privacy-preserving biometrics. Template protection, homomorphic encryption and federated learning (training models across institutions without pooling raw data), matching the data-minimisation principles of the NDPA and GDPR.",
          "Growing market. MarketsandMarkets valued the biometric system market at USD 53.22 billion in 2025 and forecast USD 95.14 billion by 2030 (MarketsandMarkets via finanzen.net). Other analysts give different figures because they define the market differently.",
          "Stronger regulation. The EU AI Act's biometric bans, NDPA 2023 and the NIMC Act 2026 point to more rules on where and how biometrics may be used.",
        ],
      },
      {
        type: "note",
        heading: "Explanation: The difference between biometrics and passkeys",
        text: "A passkey is a public-key credential. A private key is protected by an authenticator; a public key is registered with the service. At sign-in, the service issues a challenge, the authenticator performs user verification if required (often via a local biometric or PIN) and signs a response. The server verifies the signature using the public key. In typical implementations the server does not receive the biometric sample. Some passkeys are synchronised across devices; this does not mean raw fingerprints are synchronised.",
        items: [
          "Contactless capture reduces physical contact but adds lighting and pose challenges. Continuous authentication checks evidence during a session, so it needs clear limits and privacy safeguards. Federated learning trains across participants without pooling raw data by design, but model updates still require privacy and security analysis. Market forecasts and future trends in the original are projections, not guaranteed outcomes.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-72.png`,
        width: 1200,
        height: 320,
        alt: "The difference between biometrics and passkeys — original educational schematic or chart.",
        caption: "Supplementary figure 14.3 • The difference between biometrics and passkeys.",
      },
      {
        type: "note",
        heading: "Validation note: Technology trends and scope",
        text: "Vendor-reported attack increases, market forecasts and future adoption figures are context, not independently verified measurements of the whole industry. A passkey can use local biometric verification or a device PIN; the remote service normally receives cryptographic proof, not a raw fingerprint. Refer to the CBN scope note in Lecture 13 for the online banking rule.",
      },
      {
        type: "table",
        headers: ["Issue", "Why it is hard", "Possible responses"],
        rows: [
          [
            "Spoofing, deepfakes and injection",
            "Attack tools are cheap and improving fast",
            "Multi-layer liveness, device attestation, multimodal checks",
          ],
          [
            "Scale",
            "False matches grow with database size (Lecture 8); hundreds of millions of records",
            "Very low FMR, multiple traits, human adjudication",
          ],
          [
            "Universality and exclusion",
            "Worn fingerprints, disabilities, eye conditions, unenrolled people",
            "Alternative traits, manual fallback, inclusive enrolment drives",
          ],
          [
            "Poor-quality data",
            "Rushed enrolment, dirty sensors, bad lighting, power and network problems",
            "Quality control at capture, operator training, robust equipment",
          ],
          [
            "Ageing and permanence",
            "Traits change, especially in children and older people",
            "Template updates, periodic re-enrolment",
          ],
          [
            "Demographic bias",
            "Uneven error rates across groups",
            "Diverse training data, local testing, independent evaluation",
          ],
          [
            "Privacy and function creep",
            "Permanent, linkable data used beyond the original purpose",
            "Purpose limitation, DPIAs, template protection, oversight",
          ],
          [
            "Template security",
            "Stolen biometrics cannot be reset",
            "Cancelable templates, on-device matching, encryption",
          ],
          [
            "Interoperability",
            "Different vendors' templates and formats do not match",
            "ISO/IEC 19794/39794 standard formats; keep raw images",
          ],
          [
            "Cost and infrastructure",
            "Sensors, data centres, power and connectivity",
            "Shared national infrastructure; offline-capable devices",
          ],
          [
            "Public trust and legal clarity",
            "Users fear surveillance and misuse",
            "Transparency, clear law, enforcement by NDPC",
          ],
        ],
        heading: "14.4 Challenging issues — Table 14.3: Challenging issues and possible responses",
      },
      {
        type: "note",
        heading: "Explanation: Turning challenges into design requirements",
        text: "A system can fail because of poor capture, large search scale, poor labelling, bias, insecure processing, outages, ageing or exclusion. Link each problem to a measurable response: capture failure rates for accessibility; FMR/FNMR or FPIR/FNIR for matching; uptime and recovery tests for availability; demographic performance and complaint handling for fairness; access and retention audits for privacy.",
        items: [
          "For a rural enrolment centre, plan for poor connectivity and power, give operators a quality-check process and offer a documented alternative when fingerprints cannot be captured. Test offline security and reconciliation, not just the scanner's accuracy. Interoperability requires agreed record formats and compatible implementations; storing extra raw data solely for possible future use is not automatically justified.",
        ],
      },
      {
        type: "bullets",
        heading: "14.5 Research and project ideas for Nigerian students",
        items: [
          "Measure failure-to-acquire rates for fingerprints among farmers and artisans in a local market, and compare with face capture.",
          "Test a free face recognition library on West African faces under local lighting and compare error rates across groups (with ethics approval and consent).",
          "Build a simple injection-attack detector for a selfie-based onboarding flow.",
          "Design an NDPA-compliant, template-protected attendance system for a department.",
          "Compare keystroke-dynamics authentication on Nigerian keyboard and phone typing patterns.",
          "Evaluate fingerprint recognition on the SOCOFing dataset (Sokoto Coventry Fingerprint Dataset), confirming its licence before use.",
        ],
      },
      {
        type: "note",
        heading: "Explanation: Designing a research project that produces evidence",
        text: "A research question should be narrow enough to test. Example: “How does lighting affect face verification on a consented or appropriately licensed dataset?” Define a baseline, separate training/validation/test data according to the protocol, choose thresholds before final evaluation and measure capture failures, FMR and FNMR. Keep sample conditions and ground truth recorded. Compare results with the baseline, state limitations and do not claim population-wide conclusions from a small sample.",
        items: [
          "A practical project can be built using synthetic data or an appropriately licensed dataset rather than collecting classmates' biometrics unnecessarily. If collecting real samples, seek applicable ethics approval, informed participation and secure storage; avoid publishing identifiable samples or templates. Explain the method, evaluation metric, dataset and safeguards in the report. A simple, well-tested experiment is stronger than an ambitious system with no reliable evaluation.",
        ],
      },
      {
        type: "image",
        src: `${IMG}/fig-73.png`,
        width: 1200,
        height: 320,
        alt: "Designing a research project that produces evidence — original educational schematic or chart.",
        caption: "Supplementary figure 14.5 • Designing a research project that produces evidence.",
      },
      {
        type: "bullets",
        heading: "Summary",
        items: [
          "Biometrics is used in national ID, borders, policing, banking, phones, elections, workplaces, healthcare and aid.",
          "Nigeria's NIN, BVN, BVAS and SIM–NIN linkage are among Africa's largest biometric programmes.",
          "Trends: passkeys, contactless capture, deep learning, the deepfake arms race, continuous authentication, privacy-preserving methods and stronger regulation.",
          "Challenges: spoofing, scale, exclusion, data quality, ageing, bias, privacy, template security, interoperability, cost and trust.",
        ],
      },
      {
        type: "bullets",
        heading: "Exercises for Lecture 14",
        items: [
          "For each application, name a suitable trait and mode (1:1 or 1:N), and justify: (a) a hospital patient register; (b) a university exam hall; (c) a welfare cash-transfer programme; (d) a mobile money app.",
          "Classify NIN enrolment, BVN verification at a bank and BVAS accreditation as 1:1 or 1:N, and as positive or negative recognition.",
          "NIN stood at about 137 million in July 2026 and BVN at about 70 million in September 2026. Suggest two reasons for the gap and one consequence for financial inclusion.",
          "Explain the statement \"the weakest link is often the process, not the matcher\", using the SIM–NIN linkage as an example.",
          "Explain why passkeys are an example of privacy by design.",
          "Choose three challenging issues from 14.4 and explain how each affects a national-scale system such as NIN.",
          "Two market reports give 2030 forecasts of USD 95 billion and more than USD 150 billion. Give two reasons such estimates differ.",
          "Propose a final-year project addressing one issue in 14.4. State the dataset, method, evaluation metric and ethical safeguards.",
        ],
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────
  //  TOPIC 15 — PRACTICE EXERCISE BANK
  // ─────────────────────────────────────────────────────────────────
  {
    number: "15",
    title: "Practice exercise bank",
    sections: [
      {
        type: "text",
        text: "These mixed questions cover the whole course and can be used for tutorials, continuous assessment and examination revision.",
      },
      {
        type: "bullets",
        heading: "Part A: Multiple choice",
        items: [
          "Which of these is a behavioural biometric? (a) Iris (b) Palm vein (c) Keystroke dynamics (d) Retina",
          "Comparing a probe against every enrolled template is called: (a) verification (b) identification (c) enrolment (d) normalisation",
          "Raising the decision threshold on a similarity score will usually: (a) raise FMR and FNMR (b) lower FMR and raise FNMR (c) raise FMR and lower FNMR (d) leave both unchanged",
          "The equal error rate is the point where: (a) FTE = FTA (b) FMR = FNMR (c) APCER = BPCER (d) rank-1 accuracy = 100%",
          "A crossing number of 3 on a fingerprint skeleton indicates: (a) a ridge ending (b) a continuing ridge (c) a bifurcation (d) noise",
          "Daugman's IrisCode is compared using: (a) Euclidean distance (b) cosine similarity (c) Hamming distance (d) dynamic time warping",
          "The best filter for removing salt-and-pepper noise is the: (a) mean filter (b) median filter (c) Laplacian filter (d) Sobel filter",
          "Which fusion level is the most common in multibiometric systems? (a) Sensor (b) Feature (c) Score (d) Decision",
          "Under the Nigeria Data Protection Act 2023, biometric data used to uniquely identify a person is: (a) public data (b) sensitive personal data (c) anonymous data (d) not covered",
          "Feeding a deepfake video into an app through a virtual camera is a(n): (a) presentation attack at the sensor (b) injection attack (c) template theft (d) hill-climbing attack",
          "MFCC features are mainly used for: (a) fingerprints (b) faces (c) voice (d) gait",
          "Which template protection requirement stops a bank's templates being matched against a hospital's? (a) Revocability (b) Diversity (c) Performance (d) Universality",
          "The Viola–Jones detector computes rectangle sums quickly using the: (a) Fourier transform (b) integral image (c) Hough transform (d) rubber sheet model",
          "In MATLAB, Otsu's threshold is found with: (a) histeq (b) graythresh (c) medfilt2 (d) edge",
          "Which property is \"good when low\"? (a) Universality (b) Permanence (c) Circumvention (d) Collectability",
        ],
      },
      {
        type: "bullets",
        heading: "Part B: Short-answer questions",
        items: [
          "Define FTE, FTA, FMR and FNMR in one sentence each.",
          "State three advantages and three disadvantages of biometrics compared with passwords.",
          "Explain why identification is harder than verification, using the formula FPIR ≈ N × FMR.",
          "Describe the rubber sheet model and why it is needed.",
          "List the stages of a fingerprint recognition pipeline from capture to matching.",
          "Explain the difference between raw data and template data, with one example of each.",
          "Explain, with an example, how a serial multimodal system reduces failures to acquire.",
          "Describe four controls that protect the integrity of a biometric database.",
          "Explain why a vendor's claim of \"zero false matches\" in a small test is not convincing.",
          "Describe two ways deep learning has changed biometric recognition.",
        ],
      },
      {
        type: "bullets",
        heading: "Part C: Calculation questions",
        items: [
          "A 500 × 500, 8-bit fingerprint image is compressed at 15:1. Find its uncompressed and compressed sizes in kilobytes (1 KB = 1,000 bytes).",
          "Genuine scores: 0.91, 0.87, 0.82, 0.76, 0.70, 0.64, 0.58, 0.49. Impostor scores: 0.12, 0.21, 0.33, 0.41, 0.52, 0.61, 0.68, 0.74. Compute FMR and FNMR at 0.5, 0.6 and 0.7, find the approximate EER and sketch the ROC curve.",
          "With FTA = 4%, FMR = 0.1% and FNMR = 2%, compute FAR and FRR.",
          "Two 10-bit iris codes differ in 3 bits; 2 bits are masked in one image (and neither masked bit is one of the differing bits). Compute the fractional Hamming distance and decide at a threshold of 0.33.",
          "Fingerprint score 68 (range 0–100) and face score 0.30 (range −1 to 1). Normalise with min–max and fuse with weights 0.6 (finger) and 0.4 (face). Decide at 0.6.",
          "A 1:N system has FMR = 2 × 10⁻⁸ and a database of 50 million. How many false candidates per search are expected?",
          "Seven probes have true-identity ranks 1, 3, 1, 2, 1, 1, 4. Compute rank-1, rank-2 and rank-3 accuracy.",
          "With FRR = 8% and FAR = 0.2% per attempt, compute both for three attempts.",
        ],
      },
      {
        type: "bullets",
        heading: "Part D: Essay and design questions",
        items: [
          "Design a biometric attendance system for a 500-student lecture hall at a Nigerian university. Choose the trait(s), storage, threshold policy and fallback, and address NDPA 2023 compliance.",
          "Critically evaluate INEC's BVAS as a multimodal biometric system, discussing accuracy, universality, availability and trust.",
          "\"A stolen fingerprint is a lifelong compromise.\" Discuss, and explain how template protection addresses the problem.",
          "Compare fingerprint, face and iris for national-scale de-duplication of over 100 million people.",
          "Discuss the privacy and ethical issues raised by function creep in Nigeria's NIN programme.",
          "Explain how image processing techniques improve fingerprint recognition accuracy, with reference to enhancement, segmentation, morphology and feature extraction.",
        ],
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────
  //  TOPIC 16 — ANSWERS TO SELECTED EXERCISES
  // ─────────────────────────────────────────────────────────────────
  {
    number: "16",
    title: "Answers to selected exercises",
    sections: [
      {
        type: "bullets",
        heading: "Lecture 2",
        items: [
          "Ex 1: 640 × 480 = 307,200 bytes (≈ 300 KB); in 24-bit colour, 921,600 bytes.",
          "Ex 2: 14.95 + 88.05 + 28.5 = 131.5 ≈ 132.",
          "Ex 3: Negative = 191. Gamma 2: 255 × (64/255)² = 4096/255 ≈ 16.",
          "Ex 4: Cumulative counts 8, 12, 16; 7 × CDF = 3.5, 5.25, 7. New levels: 1 → 4, 2 → 5, 6 → 7.",
          "Ex 5: Mean = 160/9 ≈ 17.8; median = 20. The median removes the dark pixel.",
          "Ex 6: Gx = 0; Gy = (100 + 200 + 100) − (10 + 20 + 10) = 360. A horizontal edge.",
          "Ex 7: Split after 10: σ_B² = 0.16 × 60² = 576. After 15: 0.24 × 111.7² ≈ 2,993. After 120: 0.16 × 90² = 1,296. Otsu chooses a threshold between 15 and 120.",
          "Ex 8: Erosion = 0 0 0 0 1 0 0; dilation = 1 1 1 1 1 1 1.",
          "Ex 9: 8,000 × 2 bytes × 5 s = 80,000 bytes; a 20 ms frame = 160 samples.",
        ],
      },
      {
        type: "note",
        heading: "Validation note: Lecture 2 answer check and conventions",
        text: "Recomputed Exercises 1–9: 307,200 and 921,600 bytes; 131.5 (≈132); negative 191 and gamma 16.06; equalized levels 4, 5, 7 (round-half-up); mean 17.78 and median 20; Gx=0, Gy=360; Otsu scores 576, 2,992.67, 1,296; erosion 0000100 and dilation 1111111; 80,000 bytes and 160 samples. All agree with the supplied answer key at its stated rounding. For Ex 10, speech is approximately stable over short frames; for Ex 11, median removes impulse noise, Otsu thresholds, thinning skeletonizes, Gabor enhances oriented ridges, histogram equalization adjusts contrast.",
      },
      {
        type: "bullets",
        heading: "Lecture 4",
        items: [
          "Ex 4: (a) CN = 2, continuing ridge; (b) CN = 0, isolated point; (c) CN = 1, ridge ending; (d) CN = 3, bifurcation.",
          "Ex 5: S = 60/95 ≈ 0.63; accepted at 0.6.",
        ],
      },
      {
        type: "bullets",
        heading: "Lecture 5",
        items: [
          "Ex 2: Integral image rows: 2, 3, 3 / 5, 10, 11 / 5, 12, 18. Bottom-right 2 × 2 sum = 18 − 3 − 5 + 2 = 12 = 4 + 1 + 2 + 5.",
          "Ex 3: θ = arctan(12/60) ≈ 11.3°; eye distance = √3,744 ≈ 61.2 px; scale ≈ 0.98.",
          "Ex 4: Bits 0, 1, 1, 1, 0, 0, 1, 1 → 2 + 4 + 8 + 64 + 128 = 206.",
          "Ex 5: cos(a, b) = 1.7/(1.414 × 1.208) ≈ 0.995 (match); cos(a, c) = 0 (no match).",
        ],
      },
      {
        type: "bullets",
        heading: "Lecture 6",
        items: [
          "Ex 3: Radial distance = 25 + 0.4 × 50 = 45 px. θ = 0°: (165, 80). θ = 90°: (120, 125).",
          "Ex 4: All valid: 2/8 = 0.25. First two masked: 1/6 ≈ 0.17.",
          "Ex 5: Shift 0: 4/6 ≈ 0.67; one shift gives 0 (identical); the other gives 4/6. Final HD = 0, accepted.",
        ],
      },
      {
        type: "bullets",
        heading: "Lecture 7",
        items: [
          "Ex 3: 300 Hz ≈ 402 mel; 2,000 Hz ≈ 1,521 mel; 8,000 Hz ≈ 2,840 mel.",
          "Ex 7: Attempt 1: 35 ms (accepted); attempt 2: 300 ms (rejected).",
        ],
      },
      {
        type: "bullets",
        heading: "Lecture 8",
        items: [
          "Ex 2: 10⁻⁶ × 10⁸ = 100 expected false matches per search.",
          "Ex 3: 50,000 × 20 × 10⁻⁵ = 10 false alarms per day.",
          "Ex 4: 0.01 + 0.04 + 0.09 + 0.16 = 0.30.",
          "Ex 7: Normalised: finger 0.55, face 0.60, voice 0.80. Mean 0.65 (accept); max 0.80 (accept); min 0.55 (reject).",
          "Ex 8: AND = reject; OR = accept; majority = reject.",
        ],
      },
      {
        type: "bullets",
        heading: "Lecture 9",
        items: [
          "Ex 2: Per person 150 KB + 20 KB + 3 KB = 173 KB; × 100 million ≈ 17.3 TB.",
          "Ex 6: 490 poor templates; (9,310 × 0.01 + 490 × 0.30) ÷ 9,800 ≈ 2.45%.",
        ],
      },
      {
        type: "bullets",
        heading: "Lecture 10",
        items: [
          "Ex 4: t = 50: FAR 50%, FRR 0%. t = 60: FAR 33.3%, FRR 16.7%. t = 70: FAR 16.7%, FRR 33.3%. t = 80: FAR 0%, FRR 83.3%. EER ≈ 33.3% for thresholds above 62 and up to 66.",
          "Ex 6: Expected cost: t = 50: ₦2,000; t = 60: ≈ ₦1,497; t = 70: ≈ ₦993; t = 80: ≈ ₦817. Threshold 80 is cheapest.",
          "Ex 7: Two attempts: FRR 0.25%, FAR ≈ 1.0%. Five attempts: FRR ≈ 0.00003%, FAR ≈ 2.5%.",
        ],
      },
      {
        type: "bullets",
        heading: "Lecture 11",
        items: [
          "Ex 2: Genuine = 50 × 10 = 500; impostor = 250 × 245 ÷ 2 = 30,625.",
          "Ex 3: t = 45: FNMR 0%, FMR 30%, HTER 15%. t = 65: FNMR 20%, FMR 0%, HTER 10%. t = 75: FNMR 50%, FMR 0%, HTER 25%.",
          "Ex 4: EER = 25%, for thresholds above 0.62 and up to 0.66.",
          "Ex 5: FAR = 0.005 × 0.92 = 0.46%; FRR = 0.08 + 0.04 × 0.92 ≈ 11.7%.",
          "Ex 7: Rank 1: 50%; rank 2: 67%; rank 3: 83%; rank 4: 83%; rank 5: 100%.",
          "Ex 8: FMR < 3/10,000 = 0.03% at 95% confidence.",
        ],
      },
      {
        type: "bullets",
        heading: "Lecture 12",
        items: [
          "Ex 2: BPCER = 3/150 = 2%; APCER = 9/60 = 15%.",
          "Ex 6: Key (4, 1, 6, 2, 5, 3): 0 0 0 1 1 1. Key (2, 5, 1, 6, 3, 4): 1 1 0 0 1 0.",
          "Ex 7: h ⊕ b′ = 0 1 1 0 0 1, which differs from c in 2 bits. The code corrects only 1 error, so c is not recovered and access is denied.",
        ],
      },
      {
        type: "bullets",
        heading: "Lecture 13",
        items: [
          "Ex 2: 10⁶ possibilities; FMR = 10⁻⁶.",
          "Ex 3: 1/50 × 1/1,000 = 1 in 50,000. The attacks may not be independent: for example, malware on the user's phone could capture both.",
        ],
      },
      {
        type: "bullets",
        heading: "Exercise bank",
        items: [
          "Part A: 1 c; 2 b; 3 b; 4 b; 5 c; 6 c; 7 b; 8 c; 9 b; 10 b; 11 c; 12 b; 13 b; 14 b; 15 c.",
          "Part C1: 250,000 bytes = 250 KB uncompressed; about 16.7 KB compressed.",
          "Part C2: t = 0.5: FNMR 12.5%, FMR 50%. t = 0.6: FNMR 25%, FMR 37.5%. t = 0.7: FNMR 37.5%, FMR 12.5%. EER = 25% for thresholds above 0.61 and up to 0.64.",
          "Part C3: FAR = 0.001 × 0.96 = 0.096%; FRR = 0.04 + 0.02 × 0.96 = 5.92%.",
          "Part C4: 3/8 = 0.375; rejected at 0.33.",
          "Part C5: Finger 0.68, face 0.65; fused = 0.6 × 0.68 + 0.4 × 0.65 = 0.668; accepted.",
          "Part C6: 2 × 10⁻⁸ × 5 × 10⁷ = 1 false candidate per search on average.",
          "Part C7: Rank 1: 4/7 ≈ 57%; rank 2: 5/7 ≈ 71%; rank 3: 6/7 ≈ 86%.",
          "Part C8: FRR = 0.08³ ≈ 0.05%; FAR = 1 − 0.998³ ≈ 0.6%.",
        ],
      },
      {
        type: "note",
        heading: "Validation note: Checked numerical answers and limitations",
        text: "The supplied numerical answers were recalculated using the stated scores, formulas, conventions and rounding. A compact check register follows the original reference section. For any threshold question, first identify whether higher similarity or lower distance is a match. Report both error counts and denominators, and state whether capture failures are included. The worked labs have not been executed in MATLAB; open-ended design questions are not uniquely keyed.",
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────
  //  TOPIC 17 — GLOSSARY
  // ─────────────────────────────────────────────────────────────────
  {
    number: "17",
    title: "Glossary",
    sections: [
      {
        type: "termlist",
        heading: "Table G.1: Glossary of terms",
        items: [
          {
            term: "ABIS / AFIS",
            def: "Automated biometric / fingerprint identification system for large 1:N searches",
          },
          {
            term: "APCER / BPCER",
            def: "Attack / bona fide presentation classification error rates (ISO/IEC 30107-3)",
          },
          {
            term: "BVAS",
            def: "INEC's Bimodal Voter Accreditation System (fingerprint + face)",
          },
          {
            term: "BVN",
            def: "Bank Verification Number (CBN/NIBSS)",
          },
          {
            term: "Cancelable biometrics",
            def: "Repeatable, revocable transformation of biometric features",
          },
          {
            term: "CMC curve",
            def: "Identification rate plotted against rank k",
          },
          {
            term: "Crossing number",
            def: "Count of 0/1 changes around a skeleton pixel, used to find minutiae",
          },
          {
            term: "DET curve",
            def: "FMR against FNMR on probit axes",
          },
          {
            term: "EER",
            def: "Equal error rate, where FMR = FNMR",
          },
          {
            term: "Enrolment",
            def: "First capture and storage of a person's biometric reference",
          },
          {
            term: "FMR / FNMR",
            def: "False match / false non-match rate (matcher level)",
          },
          {
            term: "FAR / FRR",
            def: "False accept / false reject rate (system level)",
          },
          {
            term: "FTE / FTA",
            def: "Failure to enrol / failure to acquire",
          },
          {
            term: "FPIR / FNIR",
            def: "False positive / false negative identification rate (open-set 1:N)",
          },
          {
            term: "Function creep",
            def: "Use of data or a system beyond its original purpose",
          },
          {
            term: "Fuzzy commitment / vault",
            def: "Biometric cryptosystems that bind a key to a noisy biometric",
          },
          {
            term: "Gabor filter",
            def: "Gaussian-windowed wave used to enhance ridges and encode iris texture",
          },
          {
            term: "Ground truth",
            def: "The known correct labels (same or different person) for test data",
          },
          {
            term: "Hamming distance",
            def: "Fraction of valid bits that differ between two binary codes",
          },
          {
            term: "Identification (1:N)",
            def: "Searching a database to find who someone is",
          },
          {
            term: "Injection attack",
            def: "Feeding synthetic or replayed data into the pipeline, bypassing the sensor",
          },
          {
            term: "IrisCode",
            def: "Daugman's 2,048-bit phase code of the iris",
          },
          {
            term: "LBP",
            def: "Local binary pattern texture descriptor",
          },
          {
            term: "MFCC",
            def: "Mel-frequency cepstral coefficients, the standard voice features",
          },
          {
            term: "Minutiae",
            def: "Ridge endings and bifurcations in a fingerprint",
          },
          {
            term: "NDPA 2023",
            def: "Nigeria Data Protection Act 2023; s.30 makes biometric data sensitive",
          },
          {
            term: "NIN",
            def: "National Identification Number (NIMC)",
          },
          {
            term: "Otsu's method",
            def: "Automatic threshold that maximises between-class variance",
          },
          {
            term: "PAD",
            def: "Presentation attack detection (liveness detection)",
          },
          {
            term: "Rubber sheet model",
            def: "Unwrapping of the iris ring into a fixed rectangle",
          },
          {
            term: "Smart card",
            def: "Card with a secure chip that stores keys and can perform cryptography",
          },
          {
            term: "Template",
            def: "Compact feature representation of a biometric sample (ISO: biometric reference)",
          },
          {
            term: "Threshold",
            def: "Score value that turns a comparison score into accept or reject",
          },
          {
            term: "Verification (1:1)",
            def: "Checking a claimed identity",
          },
        ],
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────
  //  TOPIC 18 — REFERENCES AND FURTHER READING
  // ─────────────────────────────────────────────────────────────────
  {
    number: "18",
    title: "References and further reading",
    sections: [
      {
        type: "bullets",
        heading: "Textbooks",
        items: [
          "Jain, A. K., Ross, A. A. and Nandakumar, K. (2011). Introduction to Biometrics. Springer.",
          "Gonzalez, R. C. and Woods, R. E. Digital Image Processing (4th ed.). Pearson.",
          "Maltoni, D., Maio, D., Jain, A. K. and Feng, J. Handbook of Fingerprint Recognition (3rd ed.). Springer.",
          "Ross, A., Nandakumar, K. and Jain, A. K. (2006). Handbook of Multibiometrics. Springer.",
        ],
      },
      {
        type: "bullets",
        heading: "Key papers and sources used in these notes",
        items: [
          "Jain, Ross & Prabhakar (2004). An introduction to biometric recognition. IEEE TCSVT",
          "Daugman (2004). How iris recognition works. IEEE TCSVT",
          "Viola & Jones (2001). Rapid object detection using a boosted cascade of simple features",
          "Ratha, Connell & Bolle (2001). Enhancing security and privacy in biometrics-based authentication systems",
          "Jain, Nandakumar & Nagar (2008). Biometric template security",
          "Schroff, Kalenichenko & Philbin (2015). FaceNet",
          "Singh, Singh & Ross (2019). A comprehensive overview of biometric fusion",
          "Bansal et al. Minutiae extraction from fingerprint images: a review",
          "Kong et al. A survey of palmprint recognition",
          "Raji & Fried (2021). About face: a survey of facial recognition evaluation",
          "NIST IR 7839: fingerprint compression and resolution",
          "NIST FRTE 1:N evaluation and NIST FRTE demographics",
          "NIST AFIS training: pattern classification",
          "ISO/IEC JTC 1/SC 37 Business Plan 2025",
          "Busch (2020). Presentation attack detection, ISO/IEC 30107",
          "FBI NGI fact sheet (September 2026 data)",
          "Future of Privacy Forum: Nigeria's Data Protection Act explained",
          "TechEconomy: NIN enrolment crosses 137 million (July 2026)",
          "Legit.ng: BVN enrolment passes 70 million (September 2026)",
          "Channels TV: INEC mock accreditation (February 2023)",
          "BusinessDay: SIM–NIN linkage (August 2024)",
        ],
      },
      {
        type: "text",
        text: "Datasets for labs (check each licence before use): FVC2002/FVC2004 fingerprints; SOCOFing fingerprints; CASIA-IrisV4 (research and education only, no redistribution); Labeled Faces in the Wild (LFW). Students must not collect classmates' biometrics without informed consent, because under NDPA 2023 that is processing of sensitive personal data.",
      },
      {
        type: "text",
        heading: "Supplementary validation register",
        text: "4 December 2026 • Separate from the lecturer’s original references. Source links below support the added validation notes. Original claims that lack independently accessible evidence remain identified as unverified rather than silently rewritten.",
      },
      {
        type: "bullets",
        items: [
          "[V1] NIST SP 800-63B-4, Authenticators, Use of Biometrics — https://pages.nist.gov/800-63-4/sp800-63b/authenticators/",
          "[V2] MathWorks Image Processing Toolbox, image conversion — https://www.mathworks.com/help/images/ref/im2double.html",
          "[V3] MathWorks Audio Toolbox, mfcc — https://www.mathworks.com/help/audio/ref/mfcc.html",
          "[V4] Apple Support, About Face ID advanced technology — https://support.apple.com/en-ie/102381",
          "[V5] NIST FRTE demographic evaluation — https://pages.nist.gov/frvt/html/frvt_demographics.html",
          "[V6] NIST FRTE 1:N identification evaluation — https://pages.nist.gov/frvt/html/frvt1N.html",
          "[V7] Nigeria Data Protection Act 2023, sections 28, 30, 65; NDPC publication — https://ndpc.gov.ng/wp-content/uploads/2024/03/Nigeria_Data_Protection_Act_2023.pdf",
          "[V8] CBN, BVN and tiered-account requirements — https://www.cbn.gov.ng/PaymentsSystem/BVN.html",
          "[V9] CBN reforms, March 2026 BVN and instant-payment amendments — https://www.cbn.gov.ng/AboutCBN/Reforms.html",
          "[V10] TechCabal, 13 March 2026, reporting on online account liveness checks — https://techcabal.com/2026/03/13/cbn-mandates-liveness-checks-and-device-limits-to-fight-digital-banking-fraud/",
          "[V11] NIMC announcement, 26 June 2026 — https://nimc.gov.ng/press-releases/president-tinubu-signs-nimc-act-2026-into-law",
          "[V12] TechEconomy, July 2026, NIN enrolment crosses 137 million — https://techeconomy.ng/nin-enrolment-crosses-137-million",
          "[V13] The Sun, reporting NIBSS BVN figure as at 28 September 2026 — https://thesun.ng/nibss-bvn-database-hits-70-34m-as-banks-leverage-biometrics-to-fight-fraud/",
        ],
      },
      {
        type: "text",
        heading: "Numerical answer verification",
        text: "Selected-answer calculations in the original key, independently recomputed. Rates are fractions unless expressed as percentages. Values are rounded for readability; the original manual is not changed.",
      },
      {
        type: "bullets",
        items: [
          "Lecture 2: See the check beside the original answer key. The worked image storage, grayscale, histogram, filter, Otsu, Sobel, morphology and audio examples agree at the displayed precision.",
          "Lecture 4: Ex 4 CN = 2, 0, 1, 3. Ex 5 S = 60/95 = 0.63158, accepted at 0.6.",
          "Lecture 5: Ex 2 integral rows (2,3,3), (5,10,11), (5,12,18); block sum 12. Ex 3 angle 11.3099°, scale 60/√3744 = 0.98058. Ex 4 LBP 206. Ex 5 cosine 1.7/√(2×1.46) = 0.99485, and 0.",
          "Lecture 6: Ex 3 (165,80), (120,125). Ex 4 2/8 = 0.25; 1/6 = 0.1667. Ex 5 circular shift distances 4/6, 0, 4/6 (order depends on shift sign convention); minimum 0.",
          "Lecture 7: Ex 3 Mel values 401.97, 1521.36, 2840.02; rounding may differ by one mel. Ex 7 35 ms and 300 ms.",
          "Lecture 8: Ex 2 100 expected false candidates; Ex 3 10 expected alarms; Ex 4 0.30; Ex 7 scores 0.55, 0.60, 0.80; mean 0.65, max 0.80, min 0.55; Ex 8 reject, accept, reject.",
          "Lecture 9: Ex 2 173 kB/person × 100 million = 17.3 TB in decimal units; Ex 6 490 poor templates and FRR 2.45%.",
          "Lecture 10: Ex 4 and Ex 6 (threshold, FAR, FRR, expected cost): 50: 50%, 0%, NGN 2000.00; 60: 33.33%, 16.67%, NGN 1496.67; 70: 16.67%, 33.33%, NGN 993.33; 80: 0%, 83.33%, NGN 816.67. EER 33.33% for 62 < t ≤ 66. Ex 7: two attempts FRR 0.25%, FAR 0.9975%; five attempts FRR 0.00003125%, FAR 2.4751%.",
          "Lecture 11: Ex 2 500 genuine and 30,625 impostor pairs. Ex 3 (t, FMR, FNMR, HTER): 45: 30%, 0%, 15%; 65: 0%, 20%, 10%; 75: 0%, 50%, 25%. Ex 4 EER 25% (0.62 < t ≤ 0.66). Ex 5 FAR 0.46%, FRR 11.68%. Ex 7 50%, 66.67%, 83.33%, 83.33%, 100%. Ex 8 upper 95% bound ≈0.03%.",
          "Lecture 12: Ex 2 BPCER 2%, APCER 15%. Ex 6 000111 and 110010. Ex 7 XOR 011001, two differences from 111000; outside guaranteed correction radius. See validation note in Lecture 12.",
          "Lecture 13: Ex 2 1,000,000 PINs if leading zeroes allowed; equivalent one-attempt FMR 0.000001. Ex 3 1/50,000 = 0.002% assuming independence.",
          "Practice bank: all 15 multiple-choice keys match the questions. C1 250 kB and 16.6667 kB. C2 (t, FMR, FNMR): 0.5: 50%,12.5%; 0.6:37.5%,25%; 0.7:12.5%,37.5%; EER 25% for 0.61 < t ≤ 0.64. C3 0.096% and 5.92%. C4 0.375, reject. C5 0.668, accept. C6 expected count 1. C7 4/7,5/7,6/7. C8 FRR 0.0512%, FAR 0.5988%.",
          "Validation scope: The arithmetic above and major worked examples were reviewed. Original equations are retained as Word math objects; the added plain-text equations clarify selected rendering issues. MATLAB source was statically reviewed and selected numerical logic independently computed, but MATLAB execution and actual biometric data experiments were not performed. Dated vendor statistics and market forecasts are not independently certified; open-ended and lab questions require instructor judgement or actual experiments.",
        ],
      },
    ],
  },
];
