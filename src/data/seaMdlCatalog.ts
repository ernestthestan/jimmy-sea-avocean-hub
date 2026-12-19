import type { CareerProject } from '../types/projects';

export type CatalogGroup = 'drama_guest' | 'variety_guest' | 'drama_series';

export interface JimmySeaCatalogItem {
  group: CatalogGroup;
  project: CareerProject;
}

/**
 * Curated filmography & guest appearances catalog for Sea Tawinan Anukoolprasert
 * and Jimmy Jitaraphol Potiwihok, with verified official portrait posters,
 * full synopses, exact On-Air / Release periods, directors, and episode counts.
 */
export const JIMMY_SEA_CATALOG: JimmySeaCatalogItem[] = [
  // ==============================================================
  // 1. DRAMA GUEST & CAMEO APPEARANCES
  // ==============================================================
  {
    group: 'drama_guest',
    project: {
      id: 'proj-mdl-sea-peach-and-me',
      title: 'Peach and Me',
      englishTitle: 'Peach and Me',
      thaiTitle: 'มีสติแล้วลูกพีช',
      category: 'guest_appearances',
      artist: 'jimmysea',
      role: 'Jimmy & Sea as Special Guests (Ep. 4)',
      jimmyRole: 'Himself (Guest · Ep. 4)',
      seaRole: 'Himself (Guest · Ep. 4)',
      director: 'X Nuttapong Mongkolsawas',
      episodeCount: '4 Episodes',
      year: 'Jul 11, 2026 – Aug 1, 2026',
      status: 'guest',
      platform: 'GMM 25 / iQIYI / YouTube',
      description:
        'Following their heartwarming wedding at the Arseni mansion, Thee and Peach make a firm resolution to become more level-headed and sensible in their married life. However, Thee\'s unique definition of "sensible" involves taking Peach on a honeymoon every single week for six consecutive months, leaving Peach playfully begging for time off to return to his photography career while Rome steps up to lead Arseni amid domestic chaos and sweet moments.',
      imageUrl: 'https://i.mydramalist.com/Nd1ore_4f.jpg?v=1',
      mediaPhotos: ['https://i.mydramalist.com/Nd1ore_4f.jpg?v=1'],
      mediaFit: 'cover',
      mediaOffsetY: 50,
      watchLinks: [
        {
          label: 'Official Trailer',
          url: 'https://www.youtube.com/watch?v=YbFd6ZTFQ9g',
          platform: 'YouTube'
        }
      ],
      highlight: 'Special Guest Appearance · Episode 4',
      tags: ['#JimmySea', '#SeaTawinan', '#JimmyJitaraphol', '#PeachAndMe', '#GMMTV', '#GuestAppearance']
    }
  },
  {
    group: 'drama_guest',
    project: {
      id: 'proj-mdl-sea-ticket-to-heaven',
      title: 'Ticket to Heaven',
      englishTitle: 'Ticket to Heaven',
      thaiTitle: 'เด็กชายไม่ไปสวรรค์',
      category: 'guest_appearances',
      artist: 'sea',
      role: 'Sea as Jirasak "Joe" Tosanti (Guest Role · Ep. 4–5)',
      seaRole: 'Jirasak "Joe" Tosanti (Guest · Ep. 4–5)',
      director: 'Aof Noppharnach Chaiwimol',
      episodeCount: '6 Episodes',
      year: 'May 30, 2026 – Jul 4, 2026',
      status: 'guest',
      platform: 'GMM 25 / Viu / YouTube',
      description:
        'Set in 1996 at St. Magdalene College, an all-boys Catholic seminary, devout student Tanrak studies to become a priest in the hope that his unwavering faith will reunite him with his late parents in heaven. His quiet world is upended when he is assigned to look after Barth, a rebellious transfer student carrying deep emotional scars. As their bond deepens, Tanrak is forced to confront the painful collision between faith, grief, identity, and love. Sea Tawinan appears in a guest role as Jirasak "Joe" Tosanti (Ep. 4–5) and sings the OST "Heavenly".',
      imageUrl: 'https://i.mydramalist.com/JBvqyw_4f.jpg',
      mediaPhotos: ['https://i.mydramalist.com/JBvqyw_4f.jpg'],
      mediaFit: 'cover',
      mediaOffsetY: 50,
      watchLinks: [
        {
          label: 'Official Trailer',
          url: 'https://www.youtube.com/watch?v=9rPBmHoxQX4',
          platform: 'YouTube'
        }
      ],
      highlight: 'Guest Role (Ep. 4–5) & OST "Heavenly"',
      tags: ['#SeaTawinan', '#TicketToHeaven', '#GMMTV', '#GuestAppearance']
    }
  },
  {
    group: 'drama_guest',
    project: {
      id: 'proj-mdl-sea-wu',
      title: 'Wu',
      englishTitle: 'Wu',
      thaiTitle: 'อู',
      category: 'guest_appearances',
      artist: 'sea',
      role: 'Sea as "Top" Thawit Anantarakan (Guest Role · Ep. 1)',
      seaRole: '"Top" Thawit Anantarakan (Guest · Ep. 1)',
      director: 'Waasuthep Ketpetch',
      episodeCount: '9 Episodes',
      year: 'May 5, 2026 – Jun 30, 2026',
      status: 'guest',
      platform: 'GMM 25 / Viu / YouTube',
      description:
        'Pete is an unlucky young man carrying a fragment of a demonic spirit inside him, allowing him to sense dark and dangerous supernatural energies. His path crosses with Nirun, a mysterious figure who draws him into the hidden realm of "Wu." Together with an assembled team, the unlikely partners must battle malevolent entities and protect humanity from perilous supernatural threats. Sea Tawinan appears as a guest in Episode 1 playing "Top" Thawit Anantarakan.',
      imageUrl: 'https://m.media-amazon.com/images/M/MV5BMDVmMWZkYjgtNWQwZC00YjQyLWI4OTctODU2YjNlOWE4MDhlXkEyXkFqcGc@._V1_.jpg',
      mediaPhotos: ['https://m.media-amazon.com/images/M/MV5BMDVmMWZkYjgtNWQwZC00YjQyLWI4OTctODU2YjNlOWE4MDhlXkEyXkFqcGc@._V1_.jpg'],
      mediaFit: 'cover',
      mediaOffsetY: 50,
      watchLinks: [
        {
          label: 'Official Trailer',
          url: 'https://www.youtube.com/watch?v=qhpoAXx-dso',
          platform: 'YouTube'
        }
      ],
      highlight: 'Guest Role · Episode 1',
      tags: ['#SeaTawinan', '#WuSeries', '#GMMTV', '#GuestAppearance']
    }
  },
  {
    group: 'drama_guest',
    project: {
      id: 'proj-mdl-sea-sweet-tooth-good-dentist',
      title: 'Sweet Tooth, Good Dentist',
      englishTitle: 'Sweet Tooth, Good Dentist',
      thaiTitle: 'แฟนที่ทันตแพทย์ส่วนใหญ่แนะนำ',
      category: 'guest_appearances',
      artist: 'jimmysea',
      role: 'Jimmy as Captain (Supporting) · Sea as Sea (Cameo · Ep. 11)',
      jimmyRole: 'Captain (Supporting Role)',
      seaRole: 'Sea (Cameo · Ep. 11)',
      director: 'Pepsi Banchorn Vorasataree',
      episodeCount: '11 Episodes',
      year: 'Mar 21, 2025 – Jun 6, 2025',
      status: 'guest',
      platform: 'GMM 25 / iQIYI / YouTube',
      description:
        'Sant, a university student who runs an ASMR food channel and adores all things sugary, faces a crisis when his sweet tooth gives him a painful cavity. Forced to seek dental treatment, he winds up in the chair of Jay, a handsome yet blunt and eccentric dental student. As their prickly dynamic softens, Sant discovers Jay\'s genuinely caring heart beneath the cool exterior—leaving him wondering if the dentist\'s concern goes far beyond his teeth. Jimmy Jitaraphol plays Captain, and Sea Tawinan makes a cameo as Sea in Episode 11.',
      imageUrl: 'https://i.mydramalist.com/VXlvnv_4f.jpg',
      mediaPhotos: ['https://i.mydramalist.com/VXlvnv_4f.jpg'],
      mediaFit: 'cover',
      mediaOffsetY: 50,
      watchLinks: [
        {
          label: 'Official Trailer',
          url: 'https://www.youtube.com/watch?v=rNcKR4aOSag',
          platform: 'YouTube'
        }
      ],
      highlight: 'Jimmy as Captain · Sea Cameo (Ep. 11)',
      tags: ['#JimmySea', '#JimmyJitaraphol', '#SeaTawinan', '#SweetToothGoodDentist', '#GMMTV', '#GuestAppearance']
    }
  },
  {
    group: 'drama_guest',
    project: {
      id: 'proj-mdl-sea-perfect-10-liners',
      title: 'Perfect 10 Liners',
      englishTitle: 'Perfect 10 Liners',
      thaiTitle: 'สายรหัสเทวดา',
      category: 'guest_appearances',
      artist: 'sea',
      role: 'Sea as Thongfah (Guest Role · Ep. 6–8)',
      seaRole: 'Thongfah (Guest · Ep. 6–8)',
      director: 'New Siwaj Sawatmaneekul',
      episodeCount: '24 Episodes',
      year: 'Oct 27, 2024 – Apr 6, 2025',
      status: 'guest',
      platform: 'GMM 25 / WeTV / YouTube',
      description:
        'Adapted from JittiRain\'s engineering university romance trilogy, the series follows three intertwined love stories within the faculty\'s legendary peer-mentoring student "line": freshman Arm caught in the sights of intimidating senior Arc; brooding Yotha paired as roommates with cheerful, dark-fearing Gun; and warm-hearted Faifa helping his mentee Wine heal from heartbreak. Sea Tawinan appears in a guest arc as Thongfah across Episodes 6–8.',
      imageUrl: 'https://i.mydramalist.com/73XAvy_4f.jpg',
      mediaPhotos: ['https://i.mydramalist.com/73XAvy_4f.jpg'],
      mediaFit: 'cover',
      mediaOffsetY: 50,
      watchLinks: [
        {
          label: 'Official Trailer',
          url: 'https://www.youtube.com/watch?v=bbiPjsgdKjU',
          platform: 'YouTube'
        }
      ],
      highlight: 'Guest Role · Episodes 6–8',
      tags: ['#SeaTawinan', '#Perfect10Liners', '#GMMTV', '#GuestAppearance']
    }
  },

  // ==============================================================
  // 2. VARIETY, REALITY & TALK SHOW GUEST APPEARANCES
  // ==============================================================
  {
    group: 'variety_guest',
    project: {
      id: 'proj-mdl-sea-high-season-4',
      title: 'High Season: On the Beach (Season 4)',
      englishTitle: 'High Season: On the Beach (Season 4)',
      thaiTitle: 'High Season แคมป์ซ่าฮาทุกฤดู ซีซั่น 4',
      category: 'guest_appearances',
      artist: 'sea',
      role: 'Sea as Guest / Cast (Ep. 4–8)',
      seaRole: 'Guest / Cast (Ep. 4–8)',
      episodeCount: '8 Episodes',
      year: 'Aug 17, 2025 – Oct 5, 2025',
      status: 'guest',
      platform: 'GMM 25 / One31 / YouTube',
      description:
        'Fourth season of GMMTV\'s travel and outdoor variety series, taking artists on a sun-soaked seaside getaway filled with beach missions, zipline challenges, games, and seaside cooking. Sea Tawinan joins the trip lineup as a featured guest across Episodes 4–8.',
      imageUrl: 'https://i.mydramalist.com/PxYO48_4f.jpg',
      mediaPhotos: ['https://i.mydramalist.com/PxYO48_4f.jpg'],
      mediaFit: 'cover',
      mediaOffsetY: 50,
      watchLinks: [
        {
          label: 'GMMTV Official · EP.4',
          url: 'https://www.youtube.com/watch?v=4rbVcd6h_jk',
          platform: 'YouTube'
        }
      ],
      highlight: 'Variety Guest · Episodes 4–8',
      tags: ['#SeaTawinan', '#HighSeason', '#GMMTV', '#GuestAppearance']
    }
  },
  {
    group: 'variety_guest',
    project: {
      id: 'proj-mdl-sea-high-season-3',
      title: 'High Season: Winter (Season 3)',
      englishTitle: 'High Season: Winter (Season 3)',
      thaiTitle: 'High Season แคมป์ซ่าฮาทุกฤดู ซีซั่น 3',
      category: 'guest_appearances',
      artist: 'sea',
      role: 'Sea as Guest / Cast (Ep. 3–7)',
      seaRole: 'Guest / Cast (Ep. 3–7)',
      episodeCount: '7 Episodes',
      year: 'Jan 18, 2025 – Mar 1, 2025',
      status: 'guest',
      platform: 'GMM 25 / One31 / YouTube',
      description:
        'Winter mountain camping edition of GMMTV\'s outdoor travel variety series High Season, where GMMTV artists head up to the cool highlands to tackle chaotic camp missions, team games, and campfire talks. Sea Tawinan joins the winter trip lineup across Episodes 3–7.',
      imageUrl: 'https://pbs.twimg.com/media/GhjUEQOboAAwbS6.jpg',
      mediaPhotos: ['https://pbs.twimg.com/media/GhjUEQOboAAwbS6.jpg'],
      mediaFit: 'cover',
      mediaOffsetY: 50,
      watchLinks: [
        {
          label: 'GMMTV Official · EP.3',
          url: 'https://www.youtube.com/watch?v=N8rkglj6OF8',
          platform: 'YouTube'
        }
      ],
      highlight: 'Variety Guest · Episodes 3–7',
      tags: ['#SeaTawinan', '#HighSeason', '#GMMTV', '#GuestAppearance']
    }
  },
  {
    group: 'variety_guest',
    project: {
      id: 'proj-mdl-sea-pepsi-friend-feast',
      title: 'Pepsi Friend Feast Guide with Gemini-Fourth',
      englishTitle: 'Pepsi Friend Feast Guide with Gemini-Fourth',
      thaiTitle: 'เป๊ปซี่ มิตรชวนกิน Guide with Gemini - Fourth',
      category: 'guest_appearances',
      artist: 'sea',
      role: 'Sea as Guest (Ep. 4, 9)',
      seaRole: 'Guest (Ep. 4, 9)',
      episodeCount: '12 Episodes',
      year: 'Mar 2024 – Dec 2024',
      status: 'guest',
      platform: 'GMMTV / YouTube',
      description:
        'Food, restaurant-hopping, and friendly competition web variety series hosted by Gemini Norawit and Fourth Nattawat as they invite fellow GMMTV friends to taste iconic dishes and play playful table games. Sea Tawinan joins as a guest in Episodes 4 and 9.',
      imageUrl: 'https://i.mydramalist.com/E5pbEW_4f.jpg?v=1',
      mediaPhotos: ['https://i.mydramalist.com/E5pbEW_4f.jpg?v=1'],
      mediaFit: 'cover',
      mediaOffsetY: 50,
      watchLinks: [
        {
          label: 'GMMTV Official',
          url: 'https://www.youtube.com/watch?v=rZTsZqEA3tM',
          platform: 'YouTube'
        }
      ],
      highlight: 'Guest · Episodes 4 & 9',
      tags: ['#SeaTawinan', '#PepsiFriendFeastGuide', '#GMMTV', '#GuestAppearance']
    }
  },
  {
    group: 'variety_guest',
    project: {
      id: 'proj-mdl-jimmysea-sound-check',
      title: 'Sound Check',
      englishTitle: 'Sound Check',
      category: 'guest_appearances',
      artist: 'jimmysea',
      role: 'Jimmy & Sea as Guests (Ep. 11)',
      jimmyRole: 'Guest (Ep. 11)',
      seaRole: 'Guest (Ep. 11)',
      episodeCount: '50+ Episodes',
      year: 'Jan 2024 – Dec 2024',
      status: 'guest',
      platform: 'one31 / YouTube',
      description:
        'Music talk and live vocal performance program broadcast on Channel one31, inviting Thai singers and actors to discuss their music journeys and perform live on stage. Jimmy Jitaraphol and Sea Tawinan appeared together as featured guests in Episode 11 (March 19, 2024).',
      imageUrl: 'https://i.mydramalist.com/eYRLrp_4f.jpg?v=1',
      mediaPhotos: ['https://i.mydramalist.com/eYRLrp_4f.jpg?v=1'],
      mediaFit: 'cover',
      mediaOffsetY: 50,
      watchLinks: [
        {
          label: 'one31 Full Episode',
          url: 'https://www.youtube.com/watch?v=MUBzsNezrLE',
          platform: 'YouTube'
        }
      ],
      highlight: 'Music Talk Guest · Ep. 11',
      tags: ['#JimmySea', '#JimmyJitaraphol', '#SeaTawinan', '#SoundCheck', '#GuestAppearance']
    }
  },
  {
    group: 'variety_guest',
    project: {
      id: 'proj-mdl-jimmy-free-meal-chance',
      title: 'A Free Meal Chance, May Pepsi Treat You?',
      englishTitle: 'A Free Meal Chance, May Pepsi Treat You?',
      thaiTitle: 'ลุ้นอร่อยฟรี เป๊ปซี่ขอเลี้ยงได้ป่ะ',
      category: 'guest_appearances',
      artist: 'jimmy',
      role: 'Jimmy as Guest',
      jimmyRole: 'Guest',
      episodeCount: '6 Episodes',
      year: 'Sep 2023 – Dec 2023',
      status: 'guest',
      platform: 'GMMTV / YouTube',
      description:
        'Food-challenge variety web show by GMMTV and Pepsi where hosts and guest artists visit popular eateries and take on surprise games to win a free feast for themselves and diners. Features Jimmy Jitaraphol as a special guest.',
      imageUrl: 'https://i.mydramalist.com/qYn0XQ_4f.jpg',
      mediaPhotos: ['https://i.mydramalist.com/qYn0XQ_4f.jpg'],
      mediaFit: 'cover',
      mediaOffsetY: 50,
      watchLinks: [
        {
          label: 'GMMTV Official',
          url: 'https://www.youtube.com/watch?v=_BeYjKSpRpA',
          platform: 'YouTube'
        }
      ],
      highlight: 'Food Variety Guest',
      tags: ['#JimmyJitaraphol', '#AFreeMealChance', '#GMMTV', '#GuestAppearance']
    }
  },
  {
    group: 'variety_guest',
    project: {
      id: 'proj-mdl-sea-project-alpha',
      title: 'Project Alpha',
      englishTitle: 'Project Alpha',
      category: 'guest_appearances',
      artist: 'jimmysea',
      role: 'Jimmy & Sea as Guests (Ep. 5, 10)',
      jimmyRole: 'Guest',
      seaRole: 'Guest (Ep. 5, 10)',
      episodeCount: '12 Episodes',
      year: 'Dec 4, 2022 – Mar 5, 2023',
      status: 'guest',
      platform: 'GMM 25 / YouTube',
      description:
        'GMMTV\'s idol survival reality competition searching for five talented trainees to debut as the T-Pop boy group LYKN. Across singing, dancing, and performance evaluations, Jimmy Jitaraphol and Sea Tawinan joined as guest commentators and supporters.',
      imageUrl: 'https://i.mydramalist.com/dblpK_4f.jpg',
      mediaPhotos: ['https://i.mydramalist.com/dblpK_4f.jpg'],
      mediaFit: 'cover',
      mediaOffsetY: 50,
      watchLinks: [
        {
          label: 'Full Episode · EP.5',
          url: 'https://www.youtube.com/watch?v=I70q-yQx6xg',
          platform: 'YouTube'
        }
      ],
      highlight: 'Guest · Episodes 5 & 10',
      tags: ['#JimmySea', '#JimmyJitaraphol', '#SeaTawinan', '#ProjectAlpha', '#GMMTV', '#GuestAppearance']
    }
  },
  {
    group: 'variety_guest',
    project: {
      id: 'proj-mdl-sea-safe-house-3',
      title: 'Safe House Season 3: Best Bro Secret',
      englishTitle: 'Safe House Season 3: Best Bro Secret',
      thaiTitle: 'SAFE HOUSE บ้านลับจับ LIVE ซีซั่น 3',
      category: 'guest_appearances',
      artist: 'jimmysea',
      role: 'Jimmy & Sea as Cast Members',
      jimmyRole: 'Cast Member',
      seaRole: 'Cast Member',
      episodeCount: '7 Episodes',
      year: 'Mar 21, 2022 – Mar 27, 2022',
      status: 'guest',
      platform: 'GMMTV / YouTube',
      description:
        'Third season of GMMTV\'s seven-day live-streamed reality house show where ten GMMTV actors move under one roof to play daily missions, cook meals, reveal secrets, and bond live on camera. Features both Jimmy Jitaraphol and Sea Tawinan as core cast members.',
      imageUrl: 'https://i.mydramalist.com/vb73e_4f.jpg',
      mediaPhotos: ['https://i.mydramalist.com/vb73e_4f.jpg'],
      mediaFit: 'cover',
      mediaOffsetY: 50,
      watchLinks: [
        {
          label: 'GMMTV Official · Day 1',
          url: 'https://www.youtube.com/watch?v=C4BN7QdvvxU',
          platform: 'YouTube'
        }
      ],
      highlight: 'Reality Variety Cast · Season 3',
      tags: ['#JimmySea', '#JimmyJitaraphol', '#SeaTawinan', '#SafeHouseSS3', '#GMMTV', '#GuestAppearance']
    }
  },
  {
    group: 'variety_guest',
    project: {
      id: 'proj-mdl-sea-school-rangers',
      title: 'School Rangers',
      englishTitle: 'School Rangers',
      thaiTitle: 'รถโรงเรียน School Rangers',
      category: 'guest_appearances',
      artist: 'jimmysea',
      role: 'Jimmy & Sea as Guests (Ep. 229–230 & Specials)',
      jimmyRole: 'Guest (Ep. 229–230 & Specials)',
      seaRole: 'Guest (Ep. 229–230 & Specials)',
      episodeCount: '330+ Episodes',
      year: 'Jan 15, 2018 – Sep 2024',
      status: 'guest',
      platform: 'GMM 25 / YouTube',
      description:
        'GMMTV\'s iconic school-visit variety and game show where the Ranger hosts travel to high schools across Thailand with celebrity guests to team up with students in lively physical, quiz, and comedy missions. Jimmy Jitaraphol and Sea Tawinan appeared together as guests in Episodes 229–230 and multiple series specials.',
      imageUrl: 'https://i.mydramalist.com/X8y1Zf.jpg',
      mediaPhotos: ['https://i.mydramalist.com/X8y1Zf.jpg'],
      mediaFit: 'cover',
      mediaOffsetY: 50,
      watchLinks: [
        {
          label: 'GMMTV Official · EP.229',
          url: 'https://www.youtube.com/watch?v=iBlyB62BoIo',
          platform: 'YouTube'
        }
      ],
      highlight: 'Guest · Episodes 229–230 & Series Specials',
      tags: ['#JimmySea', '#JimmyJitaraphol', '#SeaTawinan', '#SchoolRangers', '#GMMTV', '#GuestAppearance']
    }
  },
  {
    group: 'variety_guest',
    project: {
      id: 'proj-mdl-sea-arm-share',
      title: 'Arm Share',
      englishTitle: 'Arm Share',
      category: 'guest_appearances',
      artist: 'jimmysea',
      role: 'Jimmy & Sea as Guests (Ep. 83, 89, 101, 110, 113, 184, 199+)',
      jimmyRole: 'Guest (Ep. 101, 110, 113, 184, 199+)',
      seaRole: 'Guest (Ep. 83, 89, 101, 110, 113, 184, 199+)',
      episodeCount: '200+ Episodes',
      year: 'Apr 16, 2019 – Ongoing',
      status: 'guest',
      platform: 'GMMTV / YouTube',
      description:
        'Fashion, lifestyle, cooking, and behind-the-scenes variety show hosted by Arm Weerayut Chansook, offering fans candid glimpses into GMMTV concerts, styling sessions, and artist hangouts. Jimmy Jitaraphol and Sea Tawinan have appeared together across numerous fan-favorite episodes.',
      imageUrl: 'https://i.mydramalist.com/wzDjg_4f.jpg',
      mediaPhotos: ['https://i.mydramalist.com/wzDjg_4f.jpg'],
      mediaFit: 'cover',
      mediaOffsetY: 50,
      watchLinks: [
        {
          label: 'GMMTV Official · EP.199',
          url: 'https://www.youtube.com/watch?v=8d_aQWNsOlA',
          platform: 'YouTube'
        }
      ],
      highlight: 'Recurring Guests · EP. 101, 110, 184, 199+',
      tags: ['#JimmySea', '#JimmyJitaraphol', '#SeaTawinan', '#ArmShare', '#GMMTV', '#GuestAppearance']
    }
  },
  {
    group: 'variety_guest',
    project: {
      id: 'proj-mdl-jimmy-ohm-nanon-upvel',
      title: 'Ohm Nanon Upvel',
      englishTitle: 'Ohm Nanon Upvel',
      category: 'guest_appearances',
      artist: 'jimmy',
      role: 'Jimmy as Guest (Ep. 12)',
      jimmyRole: 'Guest (Ep. 12)',
      episodeCount: '12 Episodes',
      year: 'Mar 28, 2022 – Aug 22, 2022',
      status: 'guest',
      platform: 'GMMTV / YouTube',
      description:
        'Skill-building and mission-based variety web series hosted by best friends Ohm Pawat and Nanon Korapat as they level up by learning new challenges from real-life experts. Jimmy Jitaraphol joins as the finale guest in Episode 12 for a volleyball challenge with Thai national player Pleumjit Thinkaow.',
      imageUrl: 'https://i.mydramalist.com/wyK5g_4f.jpg',
      mediaPhotos: ['https://i.mydramalist.com/wyK5g_4f.jpg'],
      mediaFit: 'cover',
      mediaOffsetY: 50,
      watchLinks: [
        {
          label: 'GMMTV Official · EP.12',
          url: 'https://www.youtube.com/watch?v=XdOhfUDdZLk',
          platform: 'YouTube'
        }
      ],
      highlight: 'Guest · Episode 12',
      tags: ['#JimmyJitaraphol', '#OhmNanonUpvel', '#GMMTV', '#GuestAppearance']
    }
  },
  {
    group: 'variety_guest',
    project: {
      id: 'proj-mdl-sea-cheer-reader',
      title: 'Cheer Reader',
      englishTitle: 'Cheer Reader',
      thaiTitle: 'ชวนอ่าน',
      category: 'guest_appearances',
      artist: 'jimmysea',
      role: 'Sea as Guest (Ep. 21) · Jimmy as Guest (Ep. 25)',
      jimmyRole: 'Guest (Ep. 25)',
      seaRole: 'Guest (Ep. 21)',
      episodeCount: '25+ Episodes',
      year: '2022',
      status: 'guest',
      platform: 'YouTube',
      description:
        'Warm, conversational book-sharing variety series where guests recommend favorite reads, reflect on personal stories, and connect over literature. Sea Tawinan appeared as the featured guest in Episode 21, and Jimmy Jitaraphol appeared as the featured guest in Episode 25.',
      imageUrl: 'https://i.mydramalist.com/vP062_4f.jpg?v=1',
      mediaPhotos: ['https://i.mydramalist.com/vP062_4f.jpg?v=1'],
      mediaFit: 'cover',
      mediaOffsetY: 50,
      watchLinks: [
        {
          label: 'EP.21 · Sea Tawinan',
          url: 'https://www.youtube.com/watch?v=MyQX9lSNTkY',
          platform: 'YouTube'
        },
        {
          label: 'EP.25 · Jimmy Jitaraphol',
          url: 'https://www.youtube.com/watch?v=gURoStNk6ag',
          platform: 'YouTube'
        }
      ],
      highlight: 'Sea (Ep. 21) & Jimmy (Ep. 25)',
      tags: ['#JimmySea', '#JimmyJitaraphol', '#SeaTawinan', '#CheerReader', '#GuestAppearance']
    }
  },
  {
    group: 'variety_guest',
    project: {
      id: 'proj-mdl-sea-jen-jud-god-jig',
      title: 'Jen Jud God Jig UP LEVEL Special',
      englishTitle: 'Jen Jud God Jig UP LEVEL Special',
      thaiTitle: 'เจนจัด ก๊อตจิก UP LEVEL',
      category: 'guest_appearances',
      artist: 'sea',
      role: 'Sea as Guest (Ep. 3)',
      seaRole: 'Guest (Ep. 3)',
      episodeCount: 'Special Series',
      year: 'Oct 31, 2021 – 2022',
      status: 'guest',
      platform: 'GMMTV / YouTube',
      description:
        'High-energy comedy talk and campus variety special hosted by Jennie Panhan and Godji Tatchakorn, teasing and interviewing rising GMMTV stars through hilarious games and candid stories. Sea Tawinan appeared as a guest in Episode 3.',
      imageUrl: 'https://i.mydramalist.com/wBReY_4f.jpg',
      mediaPhotos: ['https://i.mydramalist.com/wBReY_4f.jpg'],
      mediaFit: 'cover',
      mediaOffsetY: 50,
      watchLinks: [
        {
          label: 'GMMTV Official · EP.3',
          url: 'https://www.youtube.com/watch?v=EnA3QEE3pCI',
          platform: 'YouTube'
        }
      ],
      highlight: 'Guest · Episode 3',
      tags: ['#SeaTawinan', '#JenJudGodJig', '#GMMTV', '#GuestAppearance']
    }
  },
  {
    group: 'variety_guest',
    project: {
      id: 'proj-mdl-sea-krahai-lao',
      title: 'Krahai Lao',
      englishTitle: 'Krahai Lao',
      thaiTitle: 'กระหายเล่า',
      category: 'guest_appearances',
      artist: 'jimmysea',
      role: 'Jimmy & Sea as Guests (Ep. 25)',
      jimmyRole: 'Guest (Ep. 25)',
      seaRole: 'Guest (Ep. 25)',
      episodeCount: '25 Episodes',
      year: 'Apr 20, 2021 – Jul 12, 2022',
      status: 'guest',
      platform: 'GMMTV / YouTube',
      description:
        'GMMTV\'s witty storytelling and comedic interview web program hosted by Tay Tawan, where guests swap unbelievable personal anecdotes and try to guess which stories are real. Jimmy Jitaraphol and Sea Tawinan appeared together in the Episode 25 finale.',
      imageUrl: 'https://i.mydramalist.com/Wq4vX_4f.jpg',
      mediaPhotos: ['https://i.mydramalist.com/Wq4vX_4f.jpg'],
      mediaFit: 'cover',
      mediaOffsetY: 50,
      watchLinks: [
        {
          label: 'GMMTV Official · EP.25',
          url: 'https://www.youtube.com/watch?v=gusPufRIRUA',
          platform: 'YouTube'
        }
      ],
      highlight: 'Guest · Episode 25',
      tags: ['#JimmySea', '#JimmyJitaraphol', '#SeaTawinan', '#KrahaiLao', '#GMMTV', '#GuestAppearance']
    }
  },
  {
    group: 'variety_guest',
    project: {
      id: 'proj-mdl-sea-talk-with-toeys',
      title: 'Talk with ToeyS',
      englishTitle: 'Talk with ToeyS',
      thaiTitle: 'ทอล์ก-กะ-เทยส์',
      category: 'guest_appearances',
      artist: 'sea',
      role: 'Sea as Guest (Ep. 78)',
      seaRole: 'Guest (Ep. 78)',
      episodeCount: '100+ Episodes',
      year: 'May 2021 – 2023',
      status: 'guest',
      platform: 'GMM 25 / YouTube',
      description:
        'Beloved Thai late-night comedy talk show hosted by Pompam Niti, Jennie Panhan, Golf Kittipat, and Godji Tatchakorn, combining sharp humor, skits, and heartfelt celebrity interviews. Sea Tawinan appeared as a guest in Episode 78.',
      imageUrl: 'https://i.mydramalist.com/0J1OK_4f.jpg?v=1',
      mediaPhotos: ['https://i.mydramalist.com/0J1OK_4f.jpg?v=1'],
      mediaFit: 'cover',
      mediaOffsetY: 50,
      watchLinks: [
        {
          label: 'Official Episode · EP.78',
          url: 'https://www.youtube.com/watch?v=S8BsQuMJUe4',
          platform: 'YouTube'
        }
      ],
      highlight: 'Guest · Episode 78',
      tags: ['#SeaTawinan', '#TalkWithToeyS', '#GMMTV', '#GuestAppearance']
    }
  },
  {
    group: 'variety_guest',
    project: {
      id: 'proj-mdl-jimmy-toey-tiew-thai',
      title: 'Toey Tiew Thai',
      englishTitle: 'Toey Tiew Thai',
      thaiTitle: 'เทยเที่ยวไทย',
      category: 'guest_appearances',
      artist: 'jimmy',
      role: 'Jimmy as Guest (Ep. 341)',
      jimmyRole: 'Guest (Ep. 341)',
      episodeCount: '593 Episodes',
      year: 'Oct 8, 2011 – Jul 30, 2023',
      status: 'guest',
      platform: 'GMM 25 / YouTube',
      description:
        'Thailand\'s iconic travel and comedy variety program hosted by Pompam, Golf, Godji, and Jennie, exploring hidden gems, local delicacies, and cultural landmarks across the country with trademark wit. Jimmy Jitaraphol appeared as a guest in Episode 341.',
      imageUrl: 'https://i.mydramalist.com/BOn45_4f.jpg',
      mediaPhotos: ['https://i.mydramalist.com/BOn45_4f.jpg'],
      mediaFit: 'cover',
      mediaOffsetY: 50,
      watchLinks: [
        {
          label: 'GMMTV Official · EP.341',
          url: 'https://www.youtube.com/watch?v=o5BUGTPNYxM',
          platform: 'YouTube'
        }
      ],
      highlight: 'Guest · Episode 341',
      tags: ['#JimmyJitaraphol', '#ToeyTiewThai', '#GMMTV', '#GuestAppearance']
    }
  },

  // ==============================================================
  // 3. DRAMA SERIES (JIMMY & SEA MAIN / SUPPORTING / UPCOMING)
  // ==============================================================
  {
    group: 'drama_series',
    project: {
      id: 'proj-mdl-sea-i-will-always-save-you',
      title: 'I Will Always Save You',
      englishTitle: 'I Will Always Save You',
      thaiTitle: 'โปรดอยู่ในความคุ้มครองของป้องปืน',
      category: 'shows',
      artist: 'jimmysea',
      role: 'Jimmy as Lt. Pongpuen, Sea as Pepper (Sornrak Farlom)',
      jimmyRole: 'Lieutenant Pongpuen',
      seaRole: 'Pepper (Sornrak Farlom)',
      director: 'Jojo Tichakorn Phukhaotong',
      episodeCount: '10 Episodes',
      year: 'Dec 19, 2026 – Feb 20, 2027',
      status: 'upcoming',
      platform: 'GMM 25 / YouTube',
      description:
        'Pepper, a young musician, has his life turned upside down after accidentally witnessing a murder committed by the son of an influential politician. Placed into witness protection under the round-the-clock guard of Lieutenant Pongpuen—with whom he already shares a rocky history—the two bicker constantly. Complications escalate when Pepper enters the entertainment industry under a new alias ("Sornrak Farlom") as bait to draw out the killer, forcing Pongpuen to go undercover as his personal bodyguard while resisting growing romantic tension.',
      imageUrl: 'https://i.mydramalist.com/3odp1A_4f.jpg',
      mediaPhotos: ['https://i.mydramalist.com/3odp1A_4f.jpg'],
      mediaFit: 'cover',
      mediaOffsetY: 50,
      watchLinks: [
        {
          label: 'Official Trailer',
          url: 'https://www.youtube.com/watch?v=sCFoDuemH5k',
          platform: 'YouTube'
        }
      ],
      highlight: 'Upcoming JimmySea Main Lead Series',
      tags: ['#JimmySea', '#JimmyJitaraphol', '#SeaTawinan', '#IWillAlwaysSaveYou', '#GMMTV']
    }
  },
  {
    group: 'drama_series',
    project: {
      id: 'proj-mdl-sea-high-and-low',
      title: 'High & Low: Born to Be High',
      englishTitle: 'High & Low: Born to Be High',
      category: 'shows',
      artist: 'sea',
      role: 'Sea as Kit',
      seaRole: 'Kit',
      episodeCount: 'TBA',
      year: '2026 (Upcoming)',
      status: 'upcoming',
      platform: 'GMMTV / Parbdee Taweesuk',
      description:
        'GMMTV and Parbdee Taweesuk\'s Thai expansion of the iconic Japanese HiGH&LOW action franchise, bringing together rival youth factions, intense martial arts choreography, and loyalty-tested brotherhood in a high-stakes turf war. Features Sea Tawinan in the ensemble cast as Kit.',
      imageUrl: 'https://image.idntimes.com/post/20251126/img_3024_7c7c3f4a-e53c-4acf-9ad7-5116d2ff53e7.jpeg',
      mediaPhotos: ['https://image.idntimes.com/post/20251126/img_3024_7c7c3f4a-e53c-4acf-9ad7-5116d2ff53e7.jpeg'],
      mediaFit: 'cover',
      mediaOffsetY: 50,
      watchLinks: [
        {
          label: 'Official Pilot Trailer',
          url: 'https://www.youtube.com/watch?v=rm8qdFL_CJA',
          platform: 'YouTube'
        }
      ],
      highlight: 'Upcoming Ensemble Action Series',
      tags: ['#SeaTawinan', '#HighAndLow', '#GMMTV']
    }
  },
  {
    group: 'drama_series',
    project: {
      id: 'proj-mdl-jimmy-ploys-yearbook',
      title: "Ploy's Yearbook",
      englishTitle: "Ploy's Yearbook",
      thaiTitle: 'หนังสือรุ่นพลอย',
      category: 'shows',
      artist: 'jimmy',
      role: 'Jimmy as Mek Noppatee (Main Role)',
      jimmyRole: 'Mek Noppatee (Main Role)',
      director: 'Snap25 Team',
      episodeCount: '16 Episodes',
      year: 'Apr 8, 2024 – May 28, 2024',
      status: 'released',
      platform: 'GMM 25 / Viu / YouTube',
      description:
        "The love stories of five girls named Ploy: same name, same classroom, but completely different personalities. 'Ploy's Yearbook' takes viewers back to the era of flared skirts and shorts, an age filled with dreams and the bond of friends. What will happen when the friend group's members cross paths again fifteen years later? Although many things may have changed, their hearts remain the same.",
      imageUrl: 'https://i.mydramalist.com/602EvO_4f.jpg',
      mediaPhotos: ['https://i.mydramalist.com/602EvO_4f.jpg'],
      mediaFit: 'cover',
      mediaOffsetY: 50,
      watchLinks: [
        {
          label: 'Official Trailer',
          url: 'https://www.youtube.com/watch?v=LbO3YXnSgbA',
          platform: 'YouTube'
        }
      ],
      highlight: 'Jimmy Main Lead Role · Mek Noppatee',
      tags: ['#JimmyJitaraphol', '#PloysYearbook', '#GMMTV']
    }
  },
  {
    group: 'drama_series',
    project: {
      id: 'proj-mdl-sea-the-trainee',
      title: 'The Trainee',
      englishTitle: 'The Trainee',
      thaiTitle: 'ฝึกงานเทอมนี้ รักพี่ได้มั้ย',
      category: 'shows',
      artist: 'sea',
      role: 'Sea as "Tae" Thanat (Supporting Role)',
      seaRole: '"Tae" Thanat (Supporting Role)',
      director: 'Nat Thachai Komolphet & Prang Sasinan Pattana',
      episodeCount: '12 Episodes',
      year: 'Jun 30, 2024 – Sep 15, 2024',
      status: 'released',
      platform: 'GMM 25 / Viu / YouTube',
      description:
        'Passionate student Ryan lands an internship as an assistant director at the production house Good Pick, where he is placed under Jane—a seasoned AD notorious for his tough exterior and knack for extinguishing interns\' enthusiasm. Navigating long shoots alongside a quirky group of fellow trainees, Ryan discovers a warmer side to Jane and sets out to win his heart. Sea Tawinan appears in the supporting role of "Tae" Thanat.',
      imageUrl: 'https://i.mydramalist.com/jQrOXw_4f.jpg',
      mediaPhotos: ['https://i.mydramalist.com/jQrOXw_4f.jpg'],
      mediaFit: 'cover',
      mediaOffsetY: 50,
      watchLinks: [
        {
          label: 'Official Trailer',
          url: 'https://www.youtube.com/watch?v=nSVsbgeZ_tc',
          platform: 'YouTube'
        }
      ],
      highlight: 'Supporting Role · Tae Thanat',
      tags: ['#SeaTawinan', '#TheTrainee', '#GMMTV']
    }
  },
  {
    group: 'drama_series',
    project: {
      id: 'proj-mdl-jimmy-enchante',
      title: 'Enchanté',
      englishTitle: 'Enchanté',
      thaiTitle: 'ใครคืออองชองเต',
      category: 'shows',
      artist: 'jimmy',
      role: 'Jimmy as Sun (Supporting Role)',
      jimmyRole: 'Sun (Supporting Role)',
      director: 'Film Pawis Sowsrion',
      episodeCount: '10 Episodes',
      year: 'Jan 28, 2022 – Apr 1, 2022',
      status: 'released',
      platform: 'GMM 25 / Viu / YouTube',
      description:
        'After growing up in France, Theo returns to Thailand following his grandmother\'s passing to attend his father\'s university, reconnecting with his childhood friend Akk. When Theo discovers an anonymous note in a library book signed "Enchanté," he launches a search to uncover the mysterious writer—only for four different campus heartthrobs to step forward claiming to be the real Enchanté. Features Jimmy Jitaraphol in the supporting role of Sun.',
      imageUrl: 'https://i.mydramalist.com/BOXPV_4f.jpg?v=1',
      mediaPhotos: ['https://i.mydramalist.com/BOXPV_4f.jpg?v=1'],
      mediaFit: 'cover',
      mediaOffsetY: 50,
      watchLinks: [
        {
          label: 'Official Trailer',
          url: 'https://www.youtube.com/watch?v=7nBxV1IRIcg',
          platform: 'YouTube'
        }
      ],
      highlight: 'Supporting Role · Sun',
      tags: ['#JimmyJitaraphol', '#Enchante', '#GMMTV']
    }
  },
  {
    group: 'drama_series',
    project: {
      id: 'proj-mdl-jimmy-bad-buddy',
      title: 'Bad Buddy',
      englishTitle: 'Bad Buddy',
      thaiTitle: 'แค่เพื่อนครับเพื่อน',
      category: 'shows',
      artist: 'jimmy',
      role: 'Jimmy as Wai (Supporting Role · Acting Debut)',
      jimmyRole: 'Wai (Acting Debut)',
      director: 'Aof Noppharnach Chaiwimol',
      episodeCount: '12 Episodes',
      year: 'Oct 29, 2021 – Jan 21, 2022',
      status: 'released',
      platform: 'GMM 25 / WeTV / YouTube',
      description:
        'Born to neighboring families locked in a bitter, lifelong rivalry, Pat and Pran are raised to compete in everything from grades to sports. Exhausted by the constant hostility, the two secretly become close friends—and when they reunite in university, their hidden bond blossoms into an undeniable romance they must keep secret from their warring parents. Marked Jimmy Jitaraphol\'s acting debut in the memorable supporting role of Wai.',
      imageUrl: 'https://i.mydramalist.com/kZdb8_4f.jpg',
      mediaPhotos: ['https://i.mydramalist.com/kZdb8_4f.jpg'],
      mediaFit: 'cover',
      mediaOffsetY: 50,
      watchLinks: [
        {
          label: 'GMMTV Official · EP.1',
          url: 'https://www.youtube.com/watch?v=F4Hy7ZO_Np4',
          platform: 'YouTube'
        }
      ],
      highlight: "Jimmy Jitaraphol's Acting Debut · Wai",
      tags: ['#JimmyJitaraphol', '#BadBuddy', '#GMMTV']
    }
  },
  {
    group: 'drama_series',
    project: {
      id: 'proj-mdl-sea-55-15-never-too-late',
      title: '55:15 Never Too Late',
      englishTitle: '55:15 Never Too Late',
      category: 'shows',
      artist: 'sea',
      role: 'Sea as Pangpond (Supporting Role · Acting Debut)',
      seaRole: 'Pangpond (Acting Debut)',
      director: 'Yoo Saranyu Jiralaksanakul',
      episodeCount: '16 Episodes',
      year: 'Dec 6, 2021 – Jan 24, 2022',
      status: 'released',
      platform: 'GMM 25 / Disney+ Hotstar / YouTube',
      description:
        'Five 55-year-olds burdened by regrets and unfulfilled dreams—a voice actor, a former 1980s pop idol, a lonely bar owner, an injured ex-boxer, and a strict high school teacher—miraculously wake up one morning back inside their 15-year-old bodies, receiving an extraordinary second chance to rewrite their lives and chase what they once left behind. Marked Sea Tawinan\'s acting debut in the supporting role of Pangpond.',
      imageUrl: 'https://images.justwatch.com/poster/321384307/s718/55-15-never-too-late.jpg',
      mediaPhotos: ['https://images.justwatch.com/poster/321384307/s718/55-15-never-too-late.jpg'],
      mediaFit: 'cover',
      mediaOffsetY: 50,
      watchLinks: [
        {
          label: 'Official Trailer',
          url: 'https://www.youtube.com/watch?v=hn1hBNED8Tw',
          platform: 'YouTube'
        }
      ],
      highlight: "Sea Tawinan's Acting Debut · Pangpond",
      tags: ['#SeaTawinan', '#5515NeverTooLate', '#GMMTV']
    }
  }
];

/**
 * Supplemental metadata for core JimmySea main-lead dramas that may already exist in Firestore
 * (only fills missing episodeCount / director / On-Air period without overwriting user-edited text).
 */
export const CORE_SHOW_METADATA_FALLBACKS: Record<
  string,
  { year: string; director: string; episodeCount: string }
> = {
  viceversa: {
    year: 'Jul 16, 2022 – Oct 1, 2022',
    director: 'X Nuttapong Mongkolsawas',
    episodeCount: '12 Episodes'
  },
  ourskyy2: {
    year: 'Apr 19, 2023 – Jun 8, 2023',
    director: 'X Nuttapong Mongkolsawas',
    episodeCount: '16 Episodes'
  },
  lasttwilight: {
    year: 'Nov 10, 2023 – Jan 26, 2024',
    director: 'Aof Noppharnach Chaiwimol',
    episodeCount: '12 Episodes'
  },
  mymagicprophecy: {
    year: 'Jul 27, 2025 – Sep 28, 2025',
    director: 'A Natthaphong Wongkaweepairot',
    episodeCount: '10 Episodes'
  }
};

const normalizeCatalogTitleKey = (title?: string): string =>
  (title || '').toLowerCase().replace(/[^a-z0-9]/g, '');

const CATALOG_BY_ID = new Map<string, CareerProject>(
  JIMMY_SEA_CATALOG.map((item) => [item.project.id, item.project])
);

const CATALOG_BY_TITLE = new Map<string, CareerProject>();
JIMMY_SEA_CATALOG.forEach((item) => {
  const tKey = normalizeCatalogTitleKey(item.project.title);
  if (tKey) CATALOG_BY_TITLE.set(tKey, item.project);
  const eKey = normalizeCatalogTitleKey(item.project.englishTitle);
  if (eKey) CATALOG_BY_TITLE.set(eKey, item.project);
});

export function isOldFillerPhotoUrl(url?: string): boolean {
  if (!url || !url.trim()) return true;
  return (
    url.includes('photo-1536440136628-849c177e76a1') ||
    url.includes('photo-1489599849927-2ee91cede3ba') ||
    url.includes('photo-1514525253161-7a46d19cd819')
  );
}

export function isLandscapeTrailerThumbUrl(url?: string): boolean {
  if (!url) return false;
  return url.includes('i.ytimg.com/vi/') || url.includes('img.youtube.com/vi/');
}

export function findCatalogProjectMatch(proj: Pick<CareerProject, 'id' | 'title' | 'englishTitle'>): CareerProject | undefined {
  return (
    CATALOG_BY_ID.get(proj.id) ||
    CATALOG_BY_TITLE.get(normalizeCatalogTitleKey(proj.title)) ||
    CATALOG_BY_TITLE.get(normalizeCatalogTitleKey(proj.englishTitle))
  );
}

export function findCoreShowMetadataFallback(
  proj: Pick<CareerProject, 'title' | 'englishTitle'>
): { year: string; director: string; episodeCount: string } | undefined {
  const tKey = normalizeCatalogTitleKey(proj.title);
  const eKey = normalizeCatalogTitleKey(proj.englishTitle);
  for (const [key, meta] of Object.entries(CORE_SHOW_METADATA_FALLBACKS)) {
    if (tKey.includes(key) || eKey.includes(key)) {
      return meta;
    }
  }
  return undefined;
}

// Backwards-compatible alias
export const SEA_MDL_CATALOG = JIMMY_SEA_CATALOG;
