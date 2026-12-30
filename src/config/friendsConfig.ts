import type { FriendLink, FriendsPageConfig } from "../types/friendsConfig";
import { friendsYamlSchema } from "../utils/root-config-schemas";
import { loadRootYaml } from "../utils/root-yaml";

const FRIENDS_PAGE_DEFAULTS: FriendsPageConfig = {
	title: "",
	description: "",
	showCustomContent: true,
	showComment: true,
	randomizeSort: false,
};

const friendsYaml = loadRootYaml("data/friends.yaml", friendsYamlSchema);

export const friendsPageConfig: FriendsPageConfig = {
	...FRIENDS_PAGE_DEFAULTS,
	...(friendsYaml?.page ?? {}),
};

export const friendsConfig: FriendLink[] = friendsYaml?.links ?? [];

export const getEnabledFriends = (): FriendLink[] => {
	const friends = friendsConfig.filter((friend) => friend.enabled);

	if (friendsPageConfig.randomizeSort) {
		return friends.sort(() => Math.random() - 0.5);
	}

	return friends.sort((a, b) => b.weight - a.weight);
};
