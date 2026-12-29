local status = use "sheprd-status-dot"

return component {
    title = "Turn Summary",
    category = "Sheprd",
    icon = "circle-check",
    description = "A completed response with expandable timing and tool steps.",
    when = "Below an agent reply, separate from the results of any checks.",
    props = { turn = "Duration, time range and steps.", expanded = "Show details.", msg = "Toggle details." },
    example = {
        turn = { duration = "Finished in 46s", started = "09:40", time = "09:41", steps = { { "Run", "4 tests passed" } } },
        expanded = true,
    },
    build = function(props)
        local turn = props.turn
        local rows = {
            ui.row {
                align = "center", gap = "normal", msg = props.msg, style = { padding = 5 },
                status { status = "done" },
                ui.text { turn.duration, size = "small", style = { color = "success" } },
                ui.text { if props.expanded then turn.started .. " → " .. turn.time else turn.time, size = "small" },
                ui.icon { name = if props.expanded then "chevron-down" else "chevron-right", size = "small" },
            },
        }
        if props.expanded then
            for _, step in turn.steps do
                table.insert(rows, ui.row {
                    align = "center", gap = "small", style = { padding = { left = 24 } },
                    ui.icon { name = if step[1] == "Run" then "terminal" else "file", size = "small" },
                    ui.text { step[1], weight = "medium", size = "small" },
                    ui.text { step[2], wrap = true, size = "small" },
                })
            end
        end
        return ui.column { gap = "small", table.unpack(rows) }
    end,
}
