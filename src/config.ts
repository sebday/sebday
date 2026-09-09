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

/** Weather tile. Label stays generic until a town is set. */
export const HOME = {
  label: "UK",
  latitude: 54.0037,
  longitude: -2.5479,
} as const;

export const GITHUB_USER = "sebday" as const;

export const NOW_PLAYING_URL = "https://sebday-now.daymarketing.workers.dev";
