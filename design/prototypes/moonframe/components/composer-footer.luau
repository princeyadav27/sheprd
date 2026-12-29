local pill = use "pill"

return component {
    title = "Composer Footer",
    category = "Sheprd",
    icon = "sparkles",
    description = "The current agent, model, effort and permission below a draft.",
    when = "Show the desktop chat configuration in a preview.",
    props = { model = "Model label.", effort = "Reasoning effort." },
    example = { model = "GPT-5.4", effort = "High" },
    build = function(props)
        return ui.row {
            gap = "small", align = "center",
            ui.icon { name = "plus", size = "small" },
            pill { label = "Codex", icon = "sparkles" },
            pill { label = props.model },
            pill { label = props.effort },
            pill { label = "Ask first", icon = "shield" },
        }
    end,
}
