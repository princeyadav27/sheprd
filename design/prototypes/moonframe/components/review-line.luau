return component {
    title = "Review Line",
    category = "Sheprd",
    icon = "code",
    description = "A selectable line of a unified diff.",
    when = "Choose the line a review comment refers to.",
    props = {
        line = "Label, diff sign and code text.",
        selected = "Highlight the current target.",
        msg = "Message on selection.",
    },
    example = { line = { label = "Line 39", sign = "+", text = "  return await send(file)" }, selected = true },
    build = function(props)
        local line = props.line
        local color = if line.sign == "+" then "success" elseif line.sign == "-" then "danger" else "foreground"
        return ui.row {
            msg = props.msg, align = "center", gap = "small",
            style = { padding = 8, radius = 6, background = if props.selected then "secondary" else nil },
            ui.column { width = 84, ui.text { line.label, size = "small", style = { color = "muted-foreground" } } },
            ui.text { line.sign .. " " .. line.text, wrap = true, style = { font = "mono", color = color } },
            props.selected and ui.icon { name = "check" },
        }
    end,
}
