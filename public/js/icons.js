const P = {
  robot: '<rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 8V4M9 13v1M15 13v1M2 13v2M22 13v2"/>',
  circuit: '<circle cx="5" cy="5" r="2"/><circle cx="19" cy="19" r="2"/><circle cx="19" cy="5" r="2"/><path d="M7 5h10M5 7v6l6 6h6M19 7v10"/>',
  code: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/>',
  sensor: '<circle cx="12" cy="12" r="2"/><path d="M8 8a6 6 0 000 8M16 8a6 6 0 010 8M5 5a10 10 0 000 14M19 5a10 10 0 010 14"/>',
  motor: '<circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3"/>',
  build: '<path d="M14 6a4 4 0 005 5l-9 9a2.8 2.8 0 01-4-4l9-9zM14 6l3-3 1 4"/>',
  trophy: '<path d="M7 3h10v6a5 5 0 01-10 0zM7 5H3a4 4 0 004 5M17 5h4a4 4 0 01-4 5M12 14v4M8 21h8M10 18h4"/>',
  chip: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
  team: '<circle cx="8" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M2 20a6 6 0 0112 0M15 15a5 5 0 017 5"/>',
};
export const icon = name => P[name] ?? P.chip;
