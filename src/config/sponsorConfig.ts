import type { SponsorConfig } from "../types/sponsorConfig";
import { sponsorYamlSchema } from "../utils/root-config-schemas";
import { loadRootYaml } from "../utils/root-yaml";

const SPONSOR_DEFAULTS: SponsorConfig = {
	title: "",
	description: "",
	usage:
		"您的打赏将用于服务器维护、内容创作和功能开发，帮助我持续提供优质内容。",
	showSponsorsList: true,
	showComment: true,
	showButtonInPost: true,
	methods: [
		{
			name: "支付宝",
			icon: "fa7-brands:alipay",
			qrCode: "/assets/images/sponsor/alipay.png",
			link: "",
			description: "使用 支付宝 扫码打赏",
			enabled: true,
		},
		{
			name: "微信",
			icon: "fa7-brands:weixin",
			qrCode: "/assets/images/sponsor/wechat.png",
			link: "",
			description: "使用 微信 扫码打赏",
			enabled: true,
		},
		{
			name: "ko-fi",
			icon: "simple-icons:kofi",
			qrCode: "",
			link: "",
			description: "",
			enabled: false,
		},
		{
			name: "爱发电",
			icon: "simple-icons:afdian",
			qrCode: "",
			link: "",
			description: "",
			enabled: false,
		},
	],
	sponsors: [],
};

const sponsorYaml = loadRootYaml("data/sponsor.yaml", sponsorYamlSchema);

export const sponsorConfig: SponsorConfig = {
	title: sponsorYaml?.title ?? SPONSOR_DEFAULTS.title,
	description: sponsorYaml?.description ?? SPONSOR_DEFAULTS.description,
	usage: sponsorYaml?.usage ?? SPONSOR_DEFAULTS.usage,
	showSponsorsList:
		sponsorYaml?.showSponsorsList ?? SPONSOR_DEFAULTS.showSponsorsList,
	showComment: sponsorYaml?.showComment ?? SPONSOR_DEFAULTS.showComment,
	showButtonInPost:
		sponsorYaml?.showButtonInPost ?? SPONSOR_DEFAULTS.showButtonInPost,
	methods: sponsorYaml?.methods ?? SPONSOR_DEFAULTS.methods,
	sponsors: sponsorYaml?.sponsors ?? SPONSOR_DEFAULTS.sponsors,
};
