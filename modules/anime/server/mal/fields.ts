/** MAL field lists for AGW upstream (edge-safe; no site config imports). */
export const MAL_ANIME_FIELDS: string = [
	"id",
	"title",
	"main_picture",
	"alternative_titles",
	"mean",
	"media_type",
	"num_episodes",
	"genres",
	"start_season",
	"status",
	"list_status{status,score,num_episodes_watched,is_rewatching,updated_at,start_date,finish_date,comments}",
].join(",");

export const MAL_MANGA_FIELDS: string = [
	"id",
	"title",
	"main_picture",
	"alternative_titles",
	"mean",
	"media_type",
	"num_chapters",
	"num_volumes",
	"genres",
	"start_date",
	"status",
	"list_status{status,score,num_chapters_read,num_volumes_read,is_rereading,updated_at,start_date,finish_date,comments}",
].join(",");