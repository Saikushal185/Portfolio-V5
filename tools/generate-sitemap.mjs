// Node 22.18+ imports the portfolio data directly.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { projects, projectPath } from "../src/data/projects.ts";
import { BLOG_POSTS } from "../src/data/blogData.ts";

const base = "https://cozy.saikushal.live";
const template = readFileSync("dist/index.html", "utf8");
const pages = [
    ["/", "Sai Kushal", "Data science and ML engineering. Explore product experiments, risk models and customer analytics."],
    ["/about", "About", "My background, education and experience in data analytics and machine learning."],
    ["/skills", "Skills", "The tools behind my work, from Python and SQL to cloud platforms."],
    ["/coding", "Problem solving", "My competitive programming profiles and coding practice."],
    ["/credentials", "Credentials", "Education and certifications in data, AI and cloud computing."],
    ["/contact", "Contact", "Get in touch with Sai Kushal by note or email."],
    ["/projects", "Work", "Explore project stories, results, video demos and source code."],
    ["/blog", "Writing", "Notes on analytics, experiments and machine learning in practice."],
    ["/privacy", "Privacy Policy", "How this portfolio handles personal information."],
    ["/terms", "Terms and Conditions", "Terms for using this portfolio."],
    ...projects.map(p => [projectPath(p), p.title, p.description]),
    ...BLOG_POSTS.map(p => ["/blog/" + p.slug, p.title, p.excerpt]),
    ["/porch-inbox-7k4m", "Admin", "Private inbox.", true],
    ["/404", "Not found", "This page does not exist.", true],
];
const escape = value => value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const urls = new Set();
for (const [path, label, description, hidden] of pages) {
    if (!/^\/[a-z0-9_/-]*$/.test(path) || urls.has(path)) throw Error("Invalid or duplicate path " + path);
    if (!hidden) urls.add(path);
    const title = escape(path === "/" ? "Sai Kushal — Data Scientist & ML Engineer" : label + " — Sai Kushal");
    const url = base + path;
    const html = template.replace(/<title>.*?<\/title>/, () => "<title>" + title + "</title>")
        .replace(/<link data-rh="true" rel="canonical"[^>]*>/, hidden ? "" : '<link data-rh="true" rel="canonical" href="' + url + '" />')
        .replace(/(<meta data-rh="true"\s+(?:name|property)="([^"]+)"\s+content=")[^"]*"/g, (_, prefix, key) => {
            const value = key === "og:url" ? url : key === "robots" ? (hidden ? "noindex, nofollow" : "index, follow")
                : key.endsWith("title") ? title : escape(description);
            return prefix + value + '"';
        });
    const file = path === "/" ? "dist/index.html" : "dist" + path + ".html";
    mkdirSync(dirname(file), {recursive:true});
    writeFileSync(file, html);
}
writeFileSync("dist/sitemap.xml", '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    [...urls].map(path => "  <url><loc>" + base + path + "</loc></url>").join("\n") + "\n</urlset>\n");
console.log(urls.size, "public pages plus admin and custom 404");
