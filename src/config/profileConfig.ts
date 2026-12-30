import type { ProfileConfig } from "../types/profileConfig";
import { profileYamlSchema } from "../utils/root-config-schemas";
import { loadRootYaml } from "../utils/root-yaml";

const PROFILE_DEFAULTS: ProfileConfig = {
	avatar: "assets/images/avatar.avif",
	name: "Mark",
	bio: "Hello, I'm Mark.",
	links: [
		{
			name: "RSS",
			icon: "fa7-solid:rss",
			url: "/rss/",
			showName: false,
		},
	],
};

const profileYaml = loadRootYaml("config/profile.yaml", profileYamlSchema);

export const profileConfig: ProfileConfig = {
	avatar: profileYaml?.avatar ?? PROFILE_DEFAULTS.avatar,
	name: profileYaml?.name ?? PROFILE_DEFAULTS.name,
	bio: profileYaml?.bio ?? PROFILE_DEFAULTS.bio,
	links: profileYaml?.links ?? PROFILE_DEFAULTS.links,
};
