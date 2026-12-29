return component {
    title = "Review Comment",
    category = "Sheprd",
    icon = "message-square",
    description = "A pending comment, including its source, range and quoted code.",
    when = "Preview the batch before sending it to the simulated chat.",
    props = { note = "A review comment.", edit = "Edit message.", remove = "Remove message." },
    example = { note = {
        path = "src/upload/retry.ts", source = "Turn 4", range = "Line 39",
        code = "39 +   for (let n = 0; ; n++) {", text = "Only retry network errors.",
    } },
    build = function(props)
        local note = props.note
        return ui.column {
            gap = "small", style = { border = true, border_color = "border", padding = 14, radius = 12 },
            ui.text { note.path, weight = "medium", wrap = true },
            ui.text { note.range .. " · " .. note.source, size = "small", style = { color = "muted-foreground" } },
            ui.column {
                style = { background = "secondary", radius = 6, padding = 8 },
                ui.text { note.code, wrap = true, style = { font = "mono" }, size = "small" },
            },
            ui.text { note.text, wrap = true },
            ui.row {
                gap = "small",
                ui.button { "Edit", msg = props.edit, small = true, variant = "ghost" },
                ui.button { "Remove", msg = props.remove, small = true, variant = "ghost" },
            },
        }
    end,
}
