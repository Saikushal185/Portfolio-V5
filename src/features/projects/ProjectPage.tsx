import { Link, useParams } from "react-router-dom";
import { projectPath, projects } from "../../data/projects";
import Page from "../../shared/components/Page";
import NotFound from "../NotFound";
import { StoryDetails } from "./ProjectStory";

export default function ProjectPage() {
    const { slug } = useParams();
    const project = projects.find(p => projectPath(p) === "/projects/" + slug);
    if (!project) return <NotFound />;
    return (
        <Page title={project.title + " — Sai Kushal"} description={project.description}>
            <article className="shell py-16">
                <div className="mx-auto max-w-3xl">
                    <Link to="/projects" className="eyebrow hover:underline">← All projects</Link>
                    <p className="eyebrow mt-10 text-shade">{project.category}</p>
                    <h1 className="mt-3 font-display text-section font-bold">{project.title}</h1>
                    <StoryDetails project={project} />
                </div>
            </article>
        </Page>
    );
}
