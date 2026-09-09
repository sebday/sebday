export const SITE = {
  website: "https://sebday.dev/",
  author: "Sebastien Day",
  profile: "https://sebday.dev/",
  desc: "A blog about techie stuff",
  title: "Sebastien Day",
  ogImage: "astropaper-og.jpg",
  lightAndDarkMode: true,
  postPerIndex: 4,
  postPerPage: 8,
  scheduledPostMargin: 15 * 60 * 1000, // 15 minutes
  showArchives: true,
  showBackButton: true,
  editPost: {
    enabled: false,
    text: "Edit page",
    url: "",
  },
  dynamicOgImage: true,
  dir: "ltr",
  lang: "en",
  timezone: "Europe/London",
} as const;

/** Weather tile and /weather radar. Derby city centre. */
export const HOME = {
  label: "Derby",
  latitude: 52.9225,
  longitude: -1.4746,
} as const;

export const GITHUB_USER = "sebday" as const;

export const NOW_PLAYING_URL = "https://sebday-now.daymarketing.workers.dev";
