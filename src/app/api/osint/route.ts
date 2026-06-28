import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const location = searchParams.get("location");

  if (!location) {
    return NextResponse.json(
      { error: "Location parameter is required" },
      { status: 400 }
    );
  }

  // Base queries
  const newsQuery = encodeURIComponent(`Gempa ${location}`);
  const youtubeQuery = encodeURIComponent(`Gempa ${location} terbaru`);
  const tsunamiQuery = encodeURIComponent(`tsunami AND "${location}"`);

  try {
    const newsApiKey = process.env.NEWS_API_KEY;
    const youtubeApiKey = process.env.YOUTUBE_API_KEY;

    if (!newsApiKey || !youtubeApiKey) {
      console.error("Missing OSINT API keys");
      return NextResponse.json(
        { error: "API keys not configured" },
        { status: 500 }
      );
    }

    // Date calculations for strict 3-month filtering
    const now = new Date();
    const threeMonthsAgo = new Date();
    threeMonthsAgo.setMonth(now.getMonth() - 3);

    const youtubePublishedAfter = threeMonthsAgo.toISOString();
    const newsApiFrom = threeMonthsAgo.toISOString().split("T")[0];

    // Three parallel fetches: General News, YouTube, and Tsunami Intel
    const [newsRes, youtubeRes, tsunamiRes] = await Promise.all([
      fetch(
        `https://newsapi.org/v2/everything?q=${newsQuery}&from=${newsApiFrom}&sortBy=publishedAt&language=id&apiKey=${newsApiKey}`
      ),
      fetch(
        `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&order=date&publishedAfter=${youtubePublishedAfter}&q=${youtubeQuery}&key=${youtubeApiKey}&maxResults=2`
      ),
      fetch(
        `https://newsapi.org/v2/everything?q=${tsunamiQuery}&from=${newsApiFrom}&sortBy=publishedAt&apiKey=${newsApiKey}`
      ),
    ]);

    const newsData = await newsRes.json();
    const youtubeData = await youtubeRes.json();
    const tsunamiData = await tsunamiRes.json();

    let news = [];
    if (newsData.status === "ok" && newsData.articles) {
      news = newsData.articles.slice(0, 3).map((article: any) => ({
        title: article.title,
        source: article.source.name,
        publishedAt: article.publishedAt,
        url: article.url,
      }));
    }

    let videos = [];
    if (youtubeData.items) {
      videos = youtubeData.items.slice(0, 2).map((item: any) => ({
        id: item.id.videoId,
        title: item.snippet.title,
        channel: item.snippet.channelTitle,
      }));
    }

    let tsunamiNews = [];
    if (tsunamiData.status === "ok" && tsunamiData.articles) {
      tsunamiNews = tsunamiData.articles.slice(0, 4).map((article: any) => ({
        title: article.title,
        source: article.source.name,
        publishedAt: article.publishedAt,
        url: article.url,
      }));
    }

    return NextResponse.json({ news, videos, tsunamiNews });
  } catch (error) {
    console.error("OSINT API Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch OSINT data" },
      { status: 500 }
    );
  }
}
