/** Danh mục rút gọn cho các trang hội nghị khi không tải được JSON. */
(function () {
  'use strict';

  const SHARED_TOPICS = ['ai', 'data', 'vision', 'security'];
  const SHARED_TOPIC_LABELS = [
    'Trí tuệ nhân tạo & Học máy',
    'Khoa học dữ liệu & Dữ liệu lớn',
    'Thị giác máy tính & Đa phương tiện',
    'An toàn thông tin'
  ];

  window.ConfGuideFallbackConferences = [
    {
      name: 'SOICT 2026',
      year: '2026',
      website_url: 'https://soict.org/',
      deadline_url: 'https://soict.org/submission/',
      full_name: 'The 15th International Symposium on Information and Communication Technology',
      summarization: 'SOICT 2026 is an international symposium covering significant research areas such as AI Foundations and Big Data, Networking and Communication Technologies, Multimedia Processing, AI Applications, Generative AI, Applied Operations Research and Optimization, and Cyber Security.',
      location: 'Ho Chi Minh City, Vietnam',
      country: 'Vietnam',
      date_happen: '2026-12-04 to 2026-12-05',
      start_date: '2026-12-04',
      end_date: '2026-12-05',
      topics: [...SHARED_TOPICS],
      primary_topic: 'ai',
      topic_labels: [...SHARED_TOPIC_LABELS],
      attendance_mode: 'offline',
      attendance_label: 'Trực tiếp',
      fee_min: 250,
      fee_max: 650,
      fee_currency: 'USD',
      deadlines: [
        { name: 'Abstract Submission', date: '2026-09-20' },
        { name: 'Full Paper Submission', date: '2026-09-20' },
        { name: 'Author Notification', date: '2026-10-18' },
        { name: 'Camera-Ready Submission', date: '2026-10-30' }
      ],
      crawled_at: '2026-11-20T01:33:35+00:00',
      rank: { core: null, core_source: null, ccf: null }
    },
    {
      name: 'RIVF 2026',
      year: '2026',
      website_url: 'https://rivf2026.org/',
      deadline_url: 'https://rivf2026.org/call-for-papers.html',
      full_name: 'The 20th International Conference on Computing and Communication Technologies',
      summarization: 'RIVF 2026 is the 20th International Conference on Computing and Communication Technologies, serving as a major scientific event for researchers, professionals, and students in computing and communications.',
      location: 'VinUniversity, Hanoi',
      country: 'Vietnam',
      date_happen: '2026-12-18 to 2026-12-20',
      start_date: '2026-12-18',
      end_date: '2026-12-20',
      topics: [...SHARED_TOPICS],
      primary_topic: 'ai',
      topic_labels: [...SHARED_TOPIC_LABELS],
      attendance_mode: null,
      attendance_label: null,
      deadlines: [
        { name: 'Paper Submission', date: '2026-09-15' },
        { name: 'Camera-Ready Submission', date: '2026-11-25' }
      ],
      crawled_at: '2026-11-20T01:33:35+00:00',
      rank: { core: null, core_source: null, ccf: null }
    },
    {
      name: 'ICIIT 2027',
      year: '2027',
      website_url: 'https://www.iciit.org/',
      deadline_url: 'https://www.iciit.org/',
      full_name: '2027 12th International Conference on Intelligent Information Technology',
      summarization: 'The 12th International Conference on Intelligent Information Technology (ICIIT 2027) aims to promote the exchange of research findings and innovations in intelligent information technology.',
      location: 'Ho Chi Minh City',
      country: 'Vietnam',
      date_happen: '2027-03-04 to 2027-03-07',
      start_date: '2027-03-04',
      end_date: '2027-03-07',
      topics: [...SHARED_TOPICS],
      primary_topic: 'ai',
      topic_labels: [...SHARED_TOPIC_LABELS],
      attendance_mode: 'offline',
      attendance_label: 'Trực tiếp',
      fee_min: 180,
      fee_max: 520,
      fee_currency: 'USD',
      deadlines: [
        { name: 'Submission Deadline (Full paper)', date: '2026-11-30' },
        { name: 'Submission Deadline (Abstract)', date: '2026-12-05' },
        { name: 'Notification Date (Full paper or Abstract)', date: '2026-12-20' },
        { name: 'Registration Deadline', date: '2027-01-10' }
      ],
      crawled_at: '2026-11-20T01:38:02+00:00',
      rank: { core: null, core_source: null, ccf: null }
    },
    {
      name: 'AAMAS 2027',
      year: '2027',
      website_url: 'https://warwick.ac.uk/fac/sci/dcs/aamas2027/',
      deadline_url: 'https://warwick.ac.uk/fac/sci/dcs/aamas2027/',
      full_name: 'The 26th International Conference on Autonomous Agents and Multiagent Systems',
      summarization: 'AAMAS 2027 is the 26th International Conference on Autonomous Agents and Multiagent Systems, serving as the flagship conference for the International Foundation for Autonomous Agents and Multiagent Systems (IFAAMAS).',
      location: 'JW Marriott Hotel, Hanoi',
      country: 'Vietnam',
      date_happen: '2027-05-03 to 2027-05-07',
      start_date: '2027-05-03',
      end_date: '2027-05-07',
      topics: ['ai', 'general'],
      primary_topic: 'ai',
      topic_labels: ['Trí tuệ nhân tạo & Học máy', 'CNTT tổng hợp (nhiều lĩnh vực)'],
      attendance_mode: null,
      attendance_label: null,
      deadlines: [
        { name: 'Main Track: Abstract submission', date: '2026-10-01' },
        { name: 'Main Track: Paper submission', date: '2026-10-08' },
        { name: 'Main Track: Author notification', date: '2026-12-21' },
        { name: 'Main Track: Camera-ready paper', date: '2027-01-25' }
      ],
      crawled_at: '2026-11-20T01:38:58+00:00',
      rank: { core: 'A', core_source: 'ICORE2026', ccf: 'B' }
    },
    {
      name: 'EASE 2027',
      year: '2027',
      website_url: 'https://conf.researchr.org/home/ease-2027',
      deadline_url: 'https://conf.researchr.org/home/ease-2027',
      full_name: 'International Conference on Evaluation and Assessment in Software Engineering',
      summarization: 'EASE is an internationally leading venue for academics and practitioners to present and discuss their research on evidence-based software engineering, and its implications for software practice.',
      location: 'Hanoi',
      country: 'Vietnam',
      date_happen: '2027-06-15 to 2027-06-18',
      start_date: '2027-06-15',
      end_date: '2027-06-18',
      topics: ['software'],
      primary_topic: 'software',
      topic_labels: ['Công nghệ phần mềm'],
      attendance_mode: null,
      attendance_label: null,
      deadlines: [
        { name: 'Workshop Proposal Deadline', date: '2026-12-02' },
        { name: 'Workshop Proposal Notification', date: '2026-12-11' },
        { name: 'Research Papers Abstract Submission deadline', date: '2027-01-15' },
        { name: 'Research Papers Submission deadline', date: '2027-01-22' }
      ],
      crawled_at: '2026-11-20T01:39:25+00:00',
      rank: { core: 'A', core_source: 'ICORE2026', ccf: 'C' }
    },
    {
      name: 'IEEE SMC 2027',
      year: '2027',
      website_url: 'https://ieeesmc2027.org/',
      deadline_url: 'https://ieeesmc2027.org/key-dates/',
      full_name: '2027 IEEE International Conference on Systems, Man, and Cybernetics',
      summarization: '2027 IEEE International Conference on Systems, Man, and Cybernetics covers systems science and engineering, human-machine systems, and cybernetics.',
      location: 'Da Nang',
      country: 'Vietnam',
      date_happen: '2027-10-10 to 2027-10-13',
      start_date: '2027-10-10',
      end_date: '2027-10-13',
      topics: ['ai', 'robotics'],
      primary_topic: 'ai',
      topic_labels: ['Trí tuệ nhân tạo & Học máy', 'Robot, Tự động hóa & Điều khiển'],
      attendance_mode: 'hybrid',
      attendance_label: 'Kết hợp (trực tiếp + trực tuyến)',
      deadlines: [
        { name: 'Submission of Proposals for Special Sessions, Tutorials and Workshops', date: '2027-02-15' },
        { name: 'Paper Submission for Workshops, Regular and Special Sessions', date: '2027-04-08' },
        { name: 'Notification of Papers Acceptance for Workshops, Regular and Special Sessions', date: '2027-05-30' },
        { name: 'Final Paper Camera-Ready Submission of Regular, Special Sessions and Workshops', date: '2027-07-15' }
      ],
      crawled_at: '2026-11-20T01:42:35+00:00',
      rank: { core: 'B', core_source: 'ICORE2026', ccf: 'C' }
    },
    {
      name: 'GSETS 2027',
      year: '2027',
      website_url: 'https://www.hutech.edu.vn/gsets2027',
      deadline_url: 'https://www.hutech.edu.vn/gsets2027',
      full_name: 'The 3rd International Conference on "Green Solutions and Emerging Technologies for Sustainability" (GSETS 2027)',
      summarization: 'GSETS 2027 is a prestigious international scientific event showcasing advanced achievements in the fields of Material Science, Green Technology, Data Science, Artificial Intelligence, and emerging technologies.',
      location: 'HUTECH University (Thu Duc Campus), Ho Chi Minh City',
      country: 'Vietnam',
      date_happen: '2027-04-08 to 2027-04-10',
      start_date: '2027-04-08',
      end_date: '2027-04-10',
      topics: ['ai', 'data', 'electronics', 'general'],
      primary_topic: 'ai',
      topic_labels: [
        'Trí tuệ nhân tạo & Học máy',
        'Khoa học dữ liệu & Dữ liệu lớn',
        'Điện tử, Viễn thông & Xử lý tín hiệu',
        'CNTT tổng hợp (nhiều lĩnh vực)'
      ],
      attendance_mode: 'offline',
      attendance_label: 'Trực tiếp',
      fee_min: 40,
      fee_max: 300,
      fee_currency: 'USD',
      deadlines: [
        { name: 'Abstract Submission', date: '2026-11-23' },
        { name: 'Abstract Acceptance', date: '2026-11-30' },
        { name: 'Full-text Submission', date: '2026-12-31' },
        { name: 'Estimated Review', date: '2027-01-29' },
        { name: 'Estimated Revision', date: '2027-02-21' },
        { name: 'Registration of Attendance', date: '2027-03-20' }
      ],
      crawled_at: '2026-11-20T01:46:36+00:00',
      rank: { core: null, core_source: null, ccf: null }
    }
  ];
})();
