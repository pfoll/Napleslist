import {
  listCrossLinkNeighborhoods,
  listNeighborhoods,
} from "@/data/neighborhoods";
import {
  CATEGORY_PAGE_UPGRADES,
  getCategoryPageUpgrade,
} from "@/data/category-page-upgrades";
import { listCategoryGuides } from "@/data/category-guides";
import { listPriceIndexAreaPages } from "@/data/price-index-area-pages-v1";
import { listHomeownerGuides } from "@/lib/guides";
import { publishedNewsletterIssues } from "@/lib/newsletter";
import {
  activeServiceCategories,
  categoryToSlug,
  vendorsInCategory,
} from "@/lib/category-slug";
import {
  categoryNeighborhoodHubLinks,
  listingHref,
  listingInternalLinks,
} from "@/lib/internal-linking";
import { selectNeighborhoodVendors } from "@/lib/neighborhood-match";
import { PRICE_INDEX_RELATED_LINKS } from "@/lib/price-index";
import { buildSitemapEntries, categoryPageShouldNoindex } from "@/lib/seo";
import type { Vendor } from "@/lib/types";

function pathFromHref(href: string): string {
  if (href.startsWith("https://napleslist.com")) {
    try {
      return new URL(href).pathname || "/";
    } catch {
      return href;
    }
  }
  if (!href.startsWith("/")) return href;
  return href.split("?")[0]?.split("#")[0] || href;
}

function addEdge(
  graph: Map<string, Set<string>>,
  fromPath: string,
  toHref: string,
) {
  const to = pathFromHref(toHref);
  const from = pathFromHref(fromPath);
  if (!to.startsWith("/")) return;
  if (to === from) return;
  if (!graph.has(to)) graph.set(to, new Set());
  graph.get(to)!.add(from);
}

/** Static chrome and homepage links that appear on indexable pages. */
export function staticInboundEdges(): Array<{ from: string; to: string }> {
  const edges: Array<{ from: string; to: string }> = [];
  const footerTargets = [
    "/services",
    "/guides",
    "/neighborhoods",
    "/directory/play",
    "/directory/stay",
    "/newsletter",
    "/about",
    "/contact",
    "/faq",
    "/how-we-vet",
    "/privacy",
    "/terms",
    "/cheat-sheet",
    "/price-index",
    "/for-vendors",
    "/llms.txt",
    ...listCrossLinkNeighborhoods().map((hub) => `/neighborhoods/${hub.slug}`),
  ];
  for (const to of footerTargets) {
    edges.push({ from: "/", to });
    edges.push({ from: "/services", to });
  }
  // Site chrome logo and breadcrumb home links.
  for (const from of [
    "/services",
    "/guides",
    "/neighborhoods",
    "/newsletter",
    "/about",
    "/contact",
    "/faq",
    "/cheat-sheet",
    "/price-index",
    "/for-vendors",
  ]) {
    edges.push({ from, to: "/" });
  }

  const homeExtras = [
    "/services/category/hvac",
    "/services/category/mold-inspection-remediation",
    "/services/category/water-damage-restoration",
    "/services/category/painting",
    "/services/category/hurricane-shutters",
    "/services/category/lawn-landscaping",
    "/services/category/home-watch",
    "/guides",
    "/cheat-sheet",
    "/price-index",
    "/newsletter",
    "/guides/home-watch-cost",
    "/guides/mold-inspection-remediation-cost",
    "/guides/hurricane-shutters-cost",
    "/guides/impact-window-rebates-naples-florida",
    "/guides/5000-ac-rule-naples-florida",
    "/guides/plumber-cost-naples-florida",
    "/neighborhoods",
    "/neighborhoods/golden-gate-estates",
    "/neighborhoods/marco-island",
    "/services/southern-electric-llc",
  ];
  for (const to of homeExtras) edges.push({ from: "/", to });

  for (const guide of listHomeownerGuides()) {
    edges.push({ from: "/guides", to: `/guides/${guide.slug}` });
  }

  edges.push({ from: "/guides", to: "/cheat-sheet" });
  edges.push({ from: "/guides", to: "/price-index" });
  edges.push({ from: "/guides", to: "/services" });
  edges.push({ from: "/neighborhoods", to: "/services" });
  for (const hub of listNeighborhoods()) {
    edges.push({ from: "/neighborhoods", to: `/neighborhoods/${hub.slug}` });
  }

  for (const issue of publishedNewsletterIssues()) {
    edges.push({ from: "/newsletter", to: `/newsletter/${issue.slug}` });
  }

  for (const page of listPriceIndexAreaPages()) {
    edges.push({ from: "/price-index", to: page.path });
    if (page.categoryHref) {
      edges.push({ from: page.categoryHref, to: page.path });
    }
    edges.push({ from: page.path, to: "/price-index" });
    edges.push({ from: page.path, to: page.guideHref });
    if (page.categoryHref) {
      edges.push({ from: page.path, to: page.categoryHref });
    }
  }

  for (const group of PRICE_INDEX_RELATED_LINKS) {
    if (group.categoryHref) {
      edges.push({ from: "/price-index", to: group.categoryHref });
      edges.push({ from: group.categoryHref, to: "/price-index" });
    }
    for (const guide of group.guides) {
      edges.push({ from: "/price-index", to: guide.href });
    }
  }

  return edges;
}

/**
 * Build inbound link sets for every public sitemap path using the same
 * linking rules the pages render (footer, homepage, hubs, listings).
 */
export function buildSitemapInboundGraph(vendors: Vendor[]): Map<string, Set<string>> {
  const graph = new Map<string, Set<string>>();
  for (const edge of staticInboundEdges()) {
    addEdge(graph, edge.from, edge.to);
  }

  for (const category of activeServiceCategories(vendors)) {
    const members = vendorsInCategory(vendors, category);
    if (categoryPageShouldNoindex(category, members.length)) continue;
    const categoryPath = `/services/category/${categoryToSlug(category)}`;
    addEdge(graph, "/services", categoryPath);

    for (const vendor of members) {
      addEdge(graph, categoryPath, listingHref(vendor));
    }

    const upgrade = getCategoryPageUpgrade(categoryToSlug(category));
    const neighborhoodLinks =
      upgrade?.neighborhoods?.length
        ? upgrade.neighborhoods
        : categoryNeighborhoodHubLinks(category);
    for (const link of neighborhoodLinks) {
      addEdge(graph, categoryPath, link.href);
    }
    for (const link of upgrade?.relatedGuides ?? []) {
      addEdge(graph, categoryPath, link.href);
    }

    const guide = listCategoryGuides().find(
      (item) => item.slug === categoryToSlug(category),
    );
    if (guide?.guideSlug) {
      addEdge(graph, categoryPath, `/guides/${guide.guideSlug}`);
    }
    for (const extra of guide?.extraGuideLinks ?? []) {
      addEdge(graph, categoryPath, `/guides/${extra.slug}`);
    }
  }

  for (const vendor of vendors) {
    const from = listingHref(vendor);
    const hubs = listingInternalLinks(vendor);
    addEdge(graph, from, hubs.trade.href);
    for (const link of hubs.neighborhoods) {
      addEdge(graph, from, link.href);
    }
  }

  const counts = new Map<string, number>();
  for (const category of activeServiceCategories(vendors)) {
    counts.set(
      categoryToSlug(category),
      vendorsInCategory(vendors, category).length,
    );
  }

  for (const hub of listNeighborhoods()) {
    const from = `/neighborhoods/${hub.slug}`;
    const slice = selectNeighborhoodVendors(vendors, hub, 10);
    for (const vendor of slice) {
      addEdge(graph, from, listingHref(vendor));
    }
    for (const category of hub.priorityCategories) {
      const slug = categoryToSlug(category);
      const count = counts.get(slug) ?? 0;
      if (categoryPageShouldNoindex(category, count)) continue;
      addEdge(graph, from, `/services/category/${slug}`);
    }
    for (const guideSlug of hub.relatedGuideSlugs) {
      addEdge(graph, from, `/guides/${guideSlug}`);
    }
  }

  addEdge(graph, "/", "/guides");
  for (const guide of listHomeownerGuides()) {
    const from = `/guides/${guide.slug}`;
    addEdge(graph, "/guides", from);
    for (const related of guide.relatedGuideSlugs ?? []) {
      addEdge(graph, from, `/guides/${related}`);
    }
    for (const categorySlug of guide.categorySlugs) {
      addEdge(graph, from, `/services/category/${categorySlug}`);
    }
    for (const neighborhoodSlug of guide.neighborhoodSlugs) {
      addEdge(graph, from, `/neighborhoods/${neighborhoodSlug}`);
    }
    const blob = [
      guide.intro,
      guide.quickAnswer ?? "",
      ...guide.faqs.map((faq) => faq.answer),
      ...guide.sections.flatMap((section) => [
        ...section.paragraphs,
        ...(section.bullets ?? []),
        ...(section.blocks ?? []).flatMap((block) =>
          block.type === "p" ? [block.text] : block.items,
        ),
      ]),
    ].join("\n");
    for (const match of blob.matchAll(/\]\((\/[^)]+)\)/g)) {
      addEdge(graph, from, match[1]!);
    }
  }

  for (const upgrade of Object.values(CATEGORY_PAGE_UPGRADES)) {
    const section = upgrade.compareSection;
    if (!section) continue;
    const from = `/services/category/${upgrade.slug}`;
    const blob = [section.intro, section.closing, ...section.steps].join("\n");
    for (const match of blob.matchAll(/\]\((\/[^)]+)\)/g)) {
      addEdge(graph, from, match[1]!);
    }
  }

  return graph;
}

export function sitemapPathsMissingInbound(vendors: Vendor[]): string[] {
  const entries = buildSitemapEntries(vendors);
  const graph = buildSitemapInboundGraph(vendors);
  const missing: string[] = [];
  for (const entry of entries) {
    const path = pathFromHref(entry.url);
    const inbound = graph.get(path);
    if (!inbound || inbound.size < 1) missing.push(path);
  }
  return missing;
}
