/** Journal segmentation by a streaming DOM walk. Containers are recreated only where content lands. */
function readOutline(html, buildTOC) {
  const template = document.createElement("template");
  template.innerHTML = html ?? "";
  const headings = Object.entries(buildTOC([...template.content.children]))
    .sort((a, b) => a[1].order - b[1].order)
    .map(([slug, node]) => ({ slug, ...node }));
  return { root: template.content, headings };
}

function boundaries(headings, level) {
  const publicHeadings = headings.filter((heading) => !heading.element.closest(".secret:not(.revealed)"));
  const start = publicHeadings.findIndex((heading) => heading.level === level);
  return start === -1 ? [] : publicHeadings.slice(start).filter((heading) => heading.level <= level);
}

const titleOf = (heading) => heading.element.textContent.trim().replace(/\s+/g, " ");

export function headingLevels(html, buildTOC) {
  return readOutline(html, buildTOC).headings.reduce((levels, heading) => {
    if (!heading.element.closest(".secret:not(.revealed)")) levels[heading.level] = (levels[heading.level] ?? 0) + 1;
    return levels;
  }, {});
}

export function previewTitles(html, level, buildTOC) {
  return boundaries(readOutline(html, buildTOC).headings, level).map(titleOf);
}

export function splitHtml(html, level, buildTOC) {
  const { root, headings } = readOutline(html, buildTOC);
  const cuts = boundaries(headings, level);
  if (!cuts.length) return { intro: html, sections: [] };
  const destinations = Array.from({ length: cuts.length + 1 }, () => ({
    body: document.createElement("div"),
    copies: new Map(),
  }));
  const switches = new Map(cuts.map((heading, index) => [heading.element, index + 1]));
  let destination = destinations[0];
  // Recreate each ancestor once per output, without markers or Range.cloneContents.
  const parentCopy = (source) => {
    if (source === root) return destination.body;
    if (!destination.copies.has(source)) {
      const clone = source.cloneNode(false);
      parentCopy(source.parentNode).append(clone);
      destination.copies.set(source, clone);
    }
    return destination.copies.get(source);
  };
  const visit = (source) => {
    if (switches.has(source)) {
      destination = destinations[switches.get(source)];
      return;
    }
    if (source.childNodes.length) {
      for (const child of source.childNodes) visit(child);
    } else {
      const clone = source.cloneNode(false);
      parentCopy(source.parentNode).append(clone);
      destination.copies.set(source, clone);
    }
  };
  for (const node of root.childNodes) visit(node);
  const oldSlugs = new Map(headings.map((heading) => [heading.element, heading.slug]));
  const sections = cuts.map((cut, index) => {
    const output = destinations[index + 1];
    const newSlugs = new Map(
      Object.entries(buildTOC([...output.body.children])).map(([slug, node]) => [node.element, slug]),
    );
    const moves = [{ old: cut.slug, slug: null }];
    for (const [source, copy] of output.copies) {
      if (oldSlugs.has(source) && newSlugs.has(copy))
        moves.push({ old: oldSlugs.get(source), slug: newSlugs.get(copy) });
    }
    return { title: titleOf(cut), html: output.body.innerHTML.trim(), moves };
  });
  return { intro: destinations[0].body.innerHTML.trim(), sections };
}
