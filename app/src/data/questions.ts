export interface Question {
  id: number;
  text: string;
  category: string;
}

export const questions: Question[] = [
  {
    id: 1,
    text: "The demand analysis in Section 1.5 relies on a 2019 Manpower Survey. Given the rapid evolution of the automotive industry, particularly with Electric Vehicles (EVs), what more recent data or direct stakeholder feedback supports the continued demand for this programme's specific skill set?",
    category: "Industry Demand"
  },
  {
    id: 2,
    text: "Programme Objective (PO) #6, which is new, aims to develop students' ability to \"evaluate and analyse problems... and to make follow-up recommendations.\" How is this higher-order thinking skill developed and assessed in a way that is distinct from the other objectives?",
    category: "Programme Objectives"
  },
  {
    id: 3,
    text: "The document mentions opportunities in the Greater Bay Area. How does the curriculum concretely prepare graduates for the specific technical standards, regulations, and work culture of the automotive industry in Mainland China?",
    category: "Curriculum"
  },
  {
    id: 4,
    text: "The programme has consistently high enrolment rates, sometimes significantly exceeding planned places (e.g., 320% for S6 intake in AY21/22). What challenges does this over-enrolment present for resources like workshop space and equipment, and how are these challenges managed to maintain quality?",
    category: "Resources"
  },
  {
    id: 5,
    text: "The rationale mentions the consolidation of small-to-medium garages. How does the programme prepare graduates to be competitive for roles in larger, more technologically advanced service centres versus smaller independent workshops?",
    category: "Industry Preparation"
  },
  {
    id: 6,
    text: "Could you elaborate on the process of consulting with key industry stakeholders like CityBus, beyond the specific feedback on the \"Truck and Bus Servicing\" module, to ensure the overall programme remains relevant?",
    category: "Stakeholder Engagement"
  },
  {
    id: 7,
    text: "The document states that the Certificate of Vocational Education (Automotive Technology) is recognized by the EMSD. Are there plans to seek similar professional recognition for the Vehicle Body Repair stream or for the full Diploma award?",
    category: "Accreditation"
  },
  {
    id: 8,
    text: "The PILOs for the DVE (QF Level 3) and CVE (QF Level 2) awards have been updated to create a clearer distinction. Could you articulate the key pedagogical and assessment differences that justify the progression from \"carry out\" and \"describe\" (CVE) to \"evaluate,\" \"select,\" and \"analyse\" (DVE)?",
    category: "Learning Outcomes"
  },
  {
    id: 9,
    text: "PILO (h) for the DVE award focuses on \"problem solving and design thinking skills.\" Which specific modules and activities, beyond the Project Skills module, are designed to cultivate these skills, and how are they assessed?",
    category: "Skills Development"
  },
  {
    id: 10,
    text: "PILO (d) requires students to \"make reasoned judgment in tackling problems on safety, health and environmental concerns.\" How is this \"reasoned judgment\" assessed in a practical workshop setting, beyond simple compliance with rules?",
    category: "Assessment"
  },
  {
    id: 11,
    text: "How do you ensure that every graduate, regardless of their elective module choices, achieves all the core PILOs for their chosen stream (Automotive Technology or Vehicle Body Repair)?",
    category: "Quality Assurance"
  },
  {
    id: 12,
    text: "Table 2.1 maps PILOs to Desired Graduate Attributes. For attribute K2 (Cross-cultural and international outlook), only PILOs (b), (c), and (d) are mapped. How does the programme actively foster a global awareness beyond these specific outcomes?",
    category: "Graduate Attributes"
  },
  {
    id: 13,
    text: "The revision of PILOs for CVE and DVE is a major change. What was the primary driver for this revision, and how was it validated with stakeholders?",
    category: "Curriculum Development"
  },
  {
    id: 14,
    text: "The module Motorcycle Repair (VAE3047) has been upgraded from QF Level 2 to Level 3. What specific content additions and assessment changes, particularly regarding \"electric motorcycles and troubleshooting,\" justify this significant increase in complexity?",
    category: "Module Changes"
  },
  {
    id: 15,
    text: "Conversely, Emission Control Systems (VAE2040) had its QF credits and contact hours reduced. What is the assurance that core competencies are not being lost, especially given the increasing global focus on vehicle emissions?",
    category: "Module Changes"
  },
  {
    id: 16,
    text: "Table 3.7 lists modules with Project-Based Learning (PBL) elements. Could you provide a concrete example of an integrated project, such as the one linking Engine Servicing (VAE2041), Engine Technology (VAE2042), and Advanced Engine Technology (VAE3034), explaining how it progresses in complexity across the modules?",
    category: "Project-Based Learning"
  },
  {
    id: 17,
    text: "The programme uses English as the Medium of Instruction (MOI) for several QF Level 3 modules, including Vehicle Fault Diagnosis (EN). What specific language support and scaffolding are provided to S3-intake students to ensure they can succeed in this transition from Chinese-medium instruction?",
    category: "Language Support"
  },
  {
    id: 18,
    text: "How are the WorldSkills Occupational Standards (Table 3.9) used in practice? Are they integrated into the marking rubrics for practical assessments or used as benchmarks for workshop standards?",
    category: "Standards"
  },
  {
    id: 19,
    text: "Regarding the elective modules, what is the mechanism to ensure students receive adequate academic advising to select electives that align with their career goals (e.g., specializing in body repair vs. new energy vehicles)?",
    category: "Student Support"
  },
  {
    id: 20,
    text: "The Workplace Professional Training (VOT3004) module is based on workplace learning and assessment. What is the process for ensuring the quality and consistency of training and assessment across diverse workplaces and company trainers?",
    category: "Workplace Training"
  },
  {
    id: 21,
    text: "The curriculum includes both Project Skills (VOT3002) and a final Project (VAE3038). How does the latter build upon the skills learned in the former, and what is the mechanism to prevent redundancy?",
    category: "Curriculum Design"
  },
  {
    id: 22,
    text: "Several modules, such as Advanced Engine Technology (VAE3034), now incorporate \"elements of online delivery.\" What is the nature of this online delivery, and how does it effectively teach a hands-on, technical subject?",
    category: "Delivery Mode"
  },
  {
    id: 23,
    text: "What is the rationale for the specific QF credit requirements for the intermediate CVE awards (180 for AT, 178 for VBR)? How was this determined to represent a coherent, standalone qualification at QF Level 2?",
    category: "Qualification Framework"
  },
  {
    id: 24,
    text: "The module Aluminum Body Repair (VAE3032) is a Level 3 module. Given the specialized equipment and safety protocols required, how do you ensure students have sufficient foundational skills before taking this advanced module?",
    category: "Prerequisites"
  },
  {
    id: 25,
    text: "How does the curriculum address the software and data-heavy nature of modern automotive diagnostics, beyond the use of OBD checkers?",
    category: "Technology"
  },
  {
    id: 26,
    text: "Section 4.1 describes a student-centred approach. Can the team provide specific examples of how teaching methods and classroom activities differ in a QF Level 3 module versus a QF Level 2 module to reflect the different learning outcomes?",
    category: "Pedagogy"
  },
  {
    id: 27,
    text: "The Module Assessment Scheme (Appendix 1) shows a heavy reliance on practical work. How do you ensure consistency, fairness, and reliability in marking practical assessments across different assessors, campuses, and over time?",
    category: "Assessment"
  },
  {
    id: 28,
    text: "For modules with group projects (e.g., Project Skills), what rubrics and mechanisms are used to assess individual contributions versus the overall group output to ensure fair grading?",
    category: "Assessment"
  },
  {
    id: 29,
    text: "Section 5.3 mentions the role of External Examiners (EEs). Could you share an example of a significant recommendation made by an EE in the past and the resulting improvement that was implemented in the programme?",
    category: "Quality Assurance"
  },
  {
    id: 30,
    text: "How are the Teaching and Learning Packages (TLPs) reviewed and updated to incorporate the latest industry technologies, such as advancements in Advanced Driver-Assistance Systems (ADAS) or new battery technologies?",
    category: "Curriculum Maintenance"
  },
  {
    id: 31,
    text: "The assessment for Vehicle Fault Diagnosis (EN) (VAE3036) includes a project and a test. How does the assessment design ensure that students are evaluated on their diagnostic process and logical thinking, not just their ability to arrive at the correct answer?",
    category: "Assessment Design"
  },
  {
    id: 32,
    text: "What formative assessment strategies are used throughout the modules to give students regular feedback on their progress before they undertake summative assessments?",
    category: "Formative Assessment"
  },
  {
    id: 33,
    text: "How is student work checked for authenticity and plagiarism, particularly for written assignments and project reports?",
    category: "Academic Integrity"
  },
  {
    id: 34,
    text: "The module Customer Service for Automotive Servicing (VAE2037) is assessed via assignments and a project. How are the practical, interpersonal skills of customer service simulated and evaluated in these assessments?",
    category: "Skills Assessment"
  },
  {
    id: 35,
    text: "The assessment for Workplace Professional Training (VOT3004) is based on skill tests at the workplace. Who are the designated assessors, what training do they receive, and how is the moderation process conducted to ensure standards are met?",
    category: "Workplace Assessment"
  },
  {
    id: 36,
    text: "What is the rationale for having a final written exam for theory-heavy modules like Advanced Vehicle Technology (VAE3037) but not for highly practical ones like Bench Fitting (VAE2031)?",
    category: "Assessment Methods"
  },
  {
    id: 37,
    text: "S6-intake students enter the final year of the programme. What specific bridging courses or orientation activities are provided to ensure they can integrate academically and socially with the continuing S3-intake cohort?",
    category: "Student Support"
  },
  {
    id: 38,
    text: "The retention rate for the full-time S3 intake was 86% in AY20/21. What are the primary identified reasons for student attrition, and what targeted support strategies have been implemented to improve retention?",
    category: "Retention"
  },
  {
    id: 39,
    text: "Table 6.1 outlines the modules required for returning students with intermediate awards. What academic counselling is provided to these students to ensure they choose the appropriate pathway and understand their study plan?",
    category: "Student Support"
  },
  {
    id: 40,
    text: "What support is available for students who may have learning difficulties or require special educational needs, particularly in the workshop environment?",
    category: "Inclusive Education"
  },
  {
    id: 41,
    text: "How does the programme support students in finding relevant employment or articulating to further studies upon graduation? What are the key articulation pathways?",
    category: "Career Support"
  },
  {
    id: 42,
    text: "The Student Satisfaction scores for Programme Experience are slightly lower than for Module Experience. What is the programme team's interpretation of this data, and what actions are being taken to enhance the overall programme experience?",
    category: "Student Satisfaction"
  },
  {
    id: 43,
    text: "How are students made aware of the attendance requirement (80% for FT) and what is the process for managing and supporting students with poor attendance?",
    category: "Attendance Policy"
  },
  {
    id: 44,
    text: "Section 7.2 lists specialized facilities like the \"New Energy Vehicle Training Centre.\" Is the equipment within this centre (e.g., diagnostic tools, battery handling equipment) representative of current industry standards, and what is the formal schedule for its review and upgrade?",
    category: "Facilities"
  },
  {
    id: 45,
    text: "What professional development opportunities and training are provided to academic and supporting staff to keep them abreast of the latest automotive technologies and pedagogical approaches?",
    category: "Staff Development"
  },
  {
    id: 46,
    text: "How are the library and digital learning resources curated to ensure they are current and sufficient to support the curriculum, especially for advanced topics like hybrid vehicle systems and electronic applications?",
    category: "Learning Resources"
  },
  {
    id: 47,
    text: "The document outlines a process for programme revisions based on stakeholder feedback. Can you walk us through the lifecycle of a specific recent change, from the initial feedback received to the implementation and evaluation of its impact?",
    category: "Change Management"
  },
  {
    id: 48,
    text: "How is feedback from the Student Satisfaction surveys (Table 1.2) systematically analyzed and used to drive concrete improvements at both the module and programme level? Please provide an example.",
    category: "Feedback Analysis"
  },
  {
    id: 49,
    text: "What are the contingency plans for delivering practical, hands-on modules in the event of disruptions that limit access to workshops (e.g., public health crises)?",
    category: "Contingency Planning"
  },
  {
    id: 50,
    text: "What is the quality assurance process for the development and annual review of the Module Assessment Schemes (MAS) in Appendix 1 to ensure they remain aligned with the PILOs and industry needs?",
    category: "Quality Assurance"
  }
];
