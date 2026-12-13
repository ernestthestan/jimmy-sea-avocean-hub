import type { CareerProject } from '../types/projects';

export type CatalogGroup = 'drama_guest' | 'variety_guest' | 'drama_series';

export interface JimmySeaCatalogItem {
  group: CatalogGroup;
  project: CareerProject;
}

/**
 * Curated filmography & guest appearances catalog for Sea Tawinan Anukoolprasert
 * and Jimmy Jitaraphol Potiwihok, using official vertical portrait posters.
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
      year: '2026',
      status: 'guest',
      platform: 'GMMTV / iQIYI / YouTube',
      description:
        'Romantic-comedy sequel series to Me and Thee starring Pond Naravit and Phuwin Tangsakyuen. Jimmy Jitaraphol and Sea Tawinan make a special guest appearance in Episode 4.',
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
      year: '2026',
      status: 'guest',
      platform: 'GMMTV / YouTube',
      description:
        'Youth-romance drama directed by Jojo Tichakorn starring Gemini Norawit and Fourth Nattawat. Sea Tawinan appears in a guest role as Jirasak "Joe" Tosanti in Episodes 4–5 and also performed the OST track "Heavenly".',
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
      year: '2026',
      status: 'guest',
      platform: 'GMMTV / YouTube',
      description:
        'Fantasy-action GMMTV series starring Sky Wongravee and Nani Hirunkit. Sea Tawinan makes a guest appearance in Episode 1 playing "Top" Thawit Anantarakan.',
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
      year: '2025',
      status: 'guest',
      platform: 'GMMTV / YouTube',
      description:
        'GMMTV romantic-comedy series starring Mark Pakin and Ohm Thipakorn. Jimmy Jitaraphol plays Captain, while Sea Tawinan makes a surprise cameo appearance as Sea in Episode 11.',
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
      year: '2024–2025',
      status: 'guest',
      platform: 'GMMTV / YouTube',
      description:
        "Adapted from JittiRain's engineering university romance novels. Sea Tawinan appears in a guest arc as Thongfah across Episodes 6–8.",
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
      year: '2025',
      status: 'guest',
      platform: 'GMMTV / YouTube',
      description:
        "Fourth season of GMMTV's travel and outdoor variety show High Season set by the beach. Sea Tawinan joins as a featured guest in Episodes 4–8.",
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
      year: '2024–2025',
      status: 'guest',
      platform: 'GMMTV / YouTube',
      description:
        "Winter camping edition of GMMTV's outdoor variety series High Season. Sea Tawinan joins the winter trip lineup across Episodes 3–7.",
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
      year: '2024',
      status: 'guest',
      platform: 'GMMTV / YouTube',
      description:
        'Food and travel variety web series hosted by Gemini Norawit and Fourth Nattawat. Sea Tawinan joins as a guest in Episodes 4 and 9.',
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
      year: '2024',
      status: 'guest',
      platform: 'one31 / YouTube',
      description:
        'Music talk and live performance variety show on Channel one31. Jimmy Jitaraphol and Sea Tawinan appeared together as featured guests in Episode 11.',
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
      year: '2023',
      status: 'guest',
      platform: 'GMMTV / YouTube',
      description:
        'Food-challenge variety web show by GMMTV and Pepsi featuring GMMTV artists competing in fun restaurant games. Features Jimmy Jitaraphol as a guest.',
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
      year: '2022–2023',
      status: 'guest',
      platform: 'GMMTV / YouTube',
      description:
        'GMMTV idol survival reality show that formed the boy group LYKN. Jimmy Jitaraphol and Sea Tawinan appeared as special guests alongside fellow GMMTV artists.',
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
      year: '2022',
      status: 'guest',
      platform: 'GMMTV / YouTube',
      description:
        "Third season of GMMTV's live-streamed reality house show where artists live together for a week playing games, cooking, and sharing behind-the-scenes fun. Features both Jimmy Jitaraphol and Sea Tawinan.",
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
      year: '2022–2024',
      status: 'guest',
      platform: 'GMMTV / YouTube',
      description:
        "GMMTV's long-running school-visit game and variety show. Jimmy Jitaraphol and Sea Tawinan appeared as featured guests in Episodes 229–230 and multiple promotional specials.",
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
      year: '2021–2025',
      status: 'guest',
      platform: 'GMMTV / YouTube',
      description:
        'Lifestyle, cooking, and behind-the-scenes variety show hosted by Arm Weerayut. Jimmy Jitaraphol and Sea Tawinan have appeared together across numerous fan-favorite episodes.',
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
      year: '2022',
      status: 'guest',
      platform: 'GMMTV / YouTube',
      description:
        'Skill-challenge variety web series hosted by Ohm Pawat and Nanon Korapat. Jimmy Jitaraphol joins as a guest in Episode 12 for a volleyball challenge with Thai national player Pleumjit Thinkaow.',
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
      year: '2022',
      status: 'guest',
      platform: 'YouTube',
      description:
        'Book-sharing and conversation variety program. Sea Tawinan appeared as the featured guest in Episode 21, and Jimmy Jitaraphol appeared as the featured guest in Episode 25.',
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
      year: '2022',
      status: 'guest',
      platform: 'GMMTV / YouTube',
      description:
        'Special edition comedy and talk variety show hosted by Jennie Panhan and Godji. Sea Tawinan appeared as a guest in Episode 3.',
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
      year: '2021',
      status: 'guest',
      platform: 'GMMTV / YouTube',
      description:
        'GMMTV storytelling and comedic interview web show hosted by Tay Tawan. Jimmy Jitaraphol and Sea Tawinan appeared together as guests in Episode 25.',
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
      year: '2021',
      status: 'guest',
      platform: 'GMMTV / YouTube',
      description:
        'Popular Thai late-night comedy talk show hosted by Pompam, Jennie, Golf, and Godji. Sea Tawinan appeared as a guest in Episode 78.',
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
      year: '2021',
      status: 'guest',
      platform: 'GMMTV / YouTube',
      description:
        "Thailand's iconic travel and comedy variety show by GMMTV. Jimmy Jitaraphol appeared as a guest in Episode 341.",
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
      year: '2026',
      status: 'upcoming',
      platform: 'GMMTV / YouTube',
      description:
        'Action-romance comedy starring Jimmy Jitaraphol and Sea Tawinan. A musician is placed under witness protection with a dedicated lieutenant after accidentally witnessing a murder.',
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
      year: '2026',
      status: 'upcoming',
      platform: 'GMMTV / YouTube',
      description:
        'GMMTV adaptation and expansion of the Japanese HiGH&LOW action franchise featuring an ensemble cast including Sea Tawinan as Kit.',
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
      year: '2024',
      status: 'released',
      platform: 'GMMTV / Viu / YouTube',
      description:
        'Nostalgic romantic drama following five classmates named Ploy and the loves that shaped their lives. Jimmy Jitaraphol stars in a main lead role as Mek Noppatee.',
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
      year: '2024',
      status: 'released',
      platform: 'GMMTV / YouTube / Viu',
      description:
        'Office-romance comedy series set in a production house starring Off Jumpol and Gun Atthaphan, featuring Sea Tawinan in the supporting role of "Tae" Thanat.',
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
      year: '2022',
      status: 'released',
      platform: 'GMMTV / Viu / YouTube',
      description:
        'University romantic-mystery drama about Theo searching for the mysterious classmate who signed a library book as "Enchanté". Features Jimmy Jitaraphol in the supporting role of Sun.',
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
      year: '2021',
      status: 'released',
      platform: 'GMMTV / YouTube',
      description:
        "Critically acclaimed enemies-to-lovers university drama starring Ohm Pawat and Nanon Korapat. Marked Jimmy Jitaraphol's acting debut in the memorable supporting role of Wai.",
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
      year: '2021',
      status: 'released',
      platform: 'GMMTV / Disney+ Hotstar / YouTube',
      description:
        "Coming-of-age fantasy drama about five 55-year-olds mysteriously sent back to their 15-year-old selves. Marked Sea Tawinan's acting debut in the supporting role of Pangpond.",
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

// Backwards-compatible alias
export const SEA_MDL_CATALOG = JIMMY_SEA_CATALOG;
