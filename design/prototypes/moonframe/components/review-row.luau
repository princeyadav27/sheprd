local counts = use "diff-counts"

return component {
    title = "Review Row",
    category = "Sheprd",
    icon = "file",
    description = "A changed file or a link to all changes, with diff counts.",
    when = "Open a review from a chat or a diff from the file list.",
    props = {
        change = "A path and line counts, or totals with a files array.",
        msg = "Message on activation.",
    },
    example = { change = { path = "src/upload/retry.ts", added = 8, removed = 1 } },
    build = function(props)
        local change = props.change
        return ui.row {
            align = "center", gap = "small", msg = props.msg,
            style = { padding = 12, border = true, border_color = "border", radius = 12 },
            ui.icon { name = if change.path then "file" else "code" },
            ui.column { grow = true, ui.text { change.path or "Review changes", wrap = true } },
            counts { added = change.added, removed = change.removed, files = change.files and #change.files },
            ui.icon { name = "chevron-right", size = "small" },
        }
    end,
}
