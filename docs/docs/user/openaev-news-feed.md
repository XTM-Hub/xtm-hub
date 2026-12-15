# News Feed

News Feed keeps your connected OpenAEV product up to date with what Filigran publishes: the latest blog posts and the new OpenAEV releases on GitHub. XTM Hub relays them to your product, so you can quickly read them without having to check the Filigran blog or GitHub manually.

## Requirements

To receive News Feed items in OpenAEV, you need:

- An OpenAEV product **connected to XTM Hub** (see [OpenAEV Product Connection](openaev-connection.md)).
- OpenAEV **version 3.261210.0 or later**, which is the first version to support News Feed.
- The XTM Hub collector **enabled** in your OpenAEV configuration. It is disabled by default.

LTS versions of OpenAEV receive the blog posts, but not the OpenAEV releases yet: to receive them, you need a **non-LTS** OpenAEV version.

Once the collector is enabled, OpenAEV checks the Hub for new items **every hour** by default. News Feed items are only kept for a limited time: they are **automatically deleted after 6 months**, whether or not they were read.

## In OpenAEV

### Toast notification

As soon as OpenAEV retrieves new News Feed items, it shows a toast notification for each of them, so you immediately know new content is available. The megaphone icon in the top-right corner shows how many items you have not read yet.

Each toast has a link that opens the item: a blog post opens on the Filigran blog, a release opens on GitHub. When there are more than five new items, the remaining ones are summed up in a last line that links to the full list. Click **Dismiss all** to close all the toasts at once.

![News Feed toast notifications](../assets/images/openaev-news-feed-toast.png)

### Blog posts

All received blog posts are listed in the **Blogpost** tab of the News Feed page:

1. Click the megaphone icon in the top-right corner.
2. Open the **Blogpost** tab.
3. Click a card, or its link icon, to read the blog post on the Filigran blog.

Each card shows the cover, the title, the tags, the authors, the reading time and the publication date of the blog post. Only the six latest blog posts are listed: older ones are removed as new ones are published. A blog post that is updated or unpublished on the Filigran blog is updated or removed in OpenAEV as well.

Opening the **Blogpost** tab automatically marks the blog posts as read. When your OpenAEV product is connected or upgraded to a version that supports News Feed, the latest blog posts are added right away: you do not have to wait for the next publication.

![News Feed blog posts](../assets/images/openaev-news-feed-blogposts.png)

### Last releases

Each time a new OpenAEV version is released on GitHub, OpenAEV shows a toast notification and lists the release in the **Last releases** tab of the News Feed page:

1. Click the megaphone icon in the top-right corner.
2. Open the **Last releases** tab.
3. Click the link icon of a version to read its release notes on GitHub. Click **See all releases** to open the list of every OpenAEV release.

Opening the **Last releases** tab automatically marks the releases as read. You only receive the releases published after your OpenAEV product meets the requirements: earlier releases are not added afterwards.

![News Feed last releases](../assets/images/openaev-news-feed-last-releases.png)

### Settings

Each user can choose which News Feed types (blog posts, GitHub releases) they want to receive:

1. Click the megaphone icon in the top-right corner.
2. Open the **Settings** tab.
3. Use the **Blogpost** and **GitHub release** switches, or turn **Enable News Feed notifications** off to stop receiving every type.

![News Feed settings](../assets/images/openaev-news-feed-settings.png)

## Going further

For more information about connecting OpenAEV to XTM Hub, see the official [XTM Hub documentation of OpenAEV](https://filigran.io/docs/openaev/administer/xtm-hub/).
