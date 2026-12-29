-- build.mjs prepends the synthetic review. This shell has no providers.
local message = use "chat-message"
local composer = use "composer"
local footer = use "composer-footer"
local segmented = use "segmented"
local summary = use "turn-summary"
local reviewRow = use "review-row"
local reviewLine = use "review-line"
local reviewComment = use "review-comment"

local function fresh()
    return { page = "chat", scope = 1, draft = review.draft, notes = {}, comments = {}, expanded = false }
end

local function show(state, page, file)
    state.page, state.file = page, file
    state.line, state.anchor, state.editing = nil, nil, nil
end

local function current(state)
    return review.scopes[state.scope].files[state.file]
end

local function selectLine(state, index)
    local rows = current(state).rows
    local anchor = state.anchor
    if not anchor or anchor ~= state.line then
        anchor = index
    else
        for i = math.min(anchor, index), math.max(anchor, index) do
            if (rows[i].sign == "-") ~= (rows[index].sign == "-") then
                anchor = index
                break
            end
        end
    end
    state.anchor, state.line = anchor, index
end

local function selection(state)
    local file = current(state)
    local first, last = math.min(state.anchor, state.line), math.max(state.anchor, state.line)
    local code = {}
    local function number(row)
        return if row.sign == "-" then row.old else row.next
    end
    for index = first, last do
        local row = file.rows[index]
        table.insert(code, number(row) .. " " .. row.sign .. " " .. row.text)
    end
    local start = file.rows[first]
    local range = start.label
    if first ~= last then
        local prefix = if start.sign == "-" then "Old lines " else "Lines "
        range = prefix .. number(start) .. "–" .. number(file.rows[last])
    end
    return {
        key = `{state.scope}-{state.file}-{first}-{last}`, path = file.path, range = range,
        source = review.scopes[state.scope].source, code = table.concat(code, "\n"),
    }
end

local function send(state, value, save)
    if not value or not value:match("%S") then return end
    value = value:match("^%s*(.-)%s*$")
    if state.editing then
        state.comments[state.editing].text = value
        state.editing = nil
        return
    elseif state.line then
        local note = selection(state)
        state.notes[note.key] = nil
        if save then
            note.text = value
            table.insert(state.comments, note)
            show(state, "changes")
            return
        end
        state.sent = note.path .. " · " .. note.range .. "\n" .. value
    else
        state.sent, state.draft = value, ""
    end
    show(state, "chat")
end

local function update(state, msg)
    if msg == "reset" then
        table.clear(state)
        for k, v in fresh() do state[k] = v end
    elseif msg == "back" then
        show(state, if state.page == "changes" then "chat" else "changes")
    elseif msg == "changes" or msg == "preview" then
        show(state, msg)
    elseif msg == "steps" then
        state.expanded = not state.expanded
    elseif msg == "clear" then
        show(state, "diff", state.file)
    elseif msg == "batch" then
        local parts = {}
        for _, note in state.comments do
            table.insert(parts, table.concat({ note.path .. " · " .. note.range .. " · " .. note.source, note.code, note.text }, "\n"))
        end
        state.sent = table.concat(parts, "\n\n")
        table.clear(state.comments)
        show(state, "chat")
    elseif type(msg) == "table" and msg.select then
        state.scope = tonumber(msg.select)
    elseif type(msg) == "table" and msg.file then
        show(state, "diff", msg.file)
    elseif type(msg) == "table" and msg.line then
        selectLine(state, msg.line)
    elseif type(msg) == "table" and msg.revise then
        state.editing, state.revision = msg.revise, state.comments[msg.revise].text
    elseif type(msg) == "table" and msg.remove then
        state.editing = nil
        table.remove(state.comments, msg.remove)
        if #state.comments == 0 then show(state, "changes") end
    elseif type(msg) == "table" and msg.msg == "edit" then
        if state.editing then state.revision = msg.value
        elseif state.line then state.notes[selection(state).key] = msg.value
        else state.draft = msg.value end
    elseif msg == "send" or msg == "save" or (type(msg) == "table" and msg.msg == "send") then
        local value = if type(msg) == "table" then msg.value
            elseif state.editing then state.revision
            elseif state.line then state.notes[selection(state).key] else state.draft
        send(state, value, msg == "save")
    end
end

local function chat(state)
    local rows = {
        message { from = "user", text = review.question },
        message { text = review.answer },
        message { from = "user", text = review.prompt },
        message { text = review.result .. "\n\nThe test\n" .. review.test },
        ui.text { "Checked", weight = "medium" },
    }
    for _, item in review.checked do table.insert(rows, ui.text { "•  " .. item, wrap = true }) end
    table.insert(rows, reviewRow { change = review.scopes[1], msg = "changes" })
    table.insert(rows, summary { turn = review, expanded = state.expanded, msg = "steps" })
    if state.sent then table.insert(rows, message { from = "user", text = state.sent }) end
    return rows
end

local function view(state)
    local rows = {}
    local title, field, value, placeholder, controls
    if state.page == "chat" then
        title, field, value, placeholder = review.title, "draft", state.draft, "Message Codex"
        rows = chat(state)
    elseif state.page == "changes" then
        title = "Changes"
        local options = {}
        for i, scope in review.scopes do
            table.insert(options, { id = tostring(i), label = scope.label })
        end
        local change = review.scopes[state.scope]
        table.insert(rows, segmented { options = options, selected = tostring(state.scope) })
        table.insert(rows, ui.text { change.source, weight = "medium" })
        for i, file in change.files do
            table.insert(rows, reviewRow { change = file, msg = { file = i } })
        end
        local count = #state.comments
        if count > 0 then
            controls = ui.button { if count == 1 then "Review 1 comment" else `Review {count} comments`, msg = "preview" }
        end
    elseif state.page == "preview" then
        title = "Review comments"
        for i, note in state.comments do
            if not state.editing then
                table.insert(rows, reviewComment { note = note, edit = { revise = i }, remove = { remove = i } })
            end
        end
        if state.editing then
            local item = state.comments[state.editing]
            table.insert(rows, ui.text { item.path .. " · " .. item.range, wrap = true })
            table.insert(rows, ui.text { item.code, wrap = true, style = { font = "mono" } })
            field, value, placeholder = "revision", state.revision, "Edit comment"
            controls = ui.button { "Cancel", msg = "preview" }
        else
            controls = ui.column {
                gap = "small",
                state.draft ~= "" and ui.text { "Your draft stays unsent · " .. state.draft, size = "small", wrap = true },
                ui.button { "Send to this chat", msg = "batch" },
            }
        end
    else
        local file = current(state)
        title = file.path
        for i, line in file.rows do
            local selected = state.line ~= nil and i >= math.min(state.anchor, state.line) and i <= math.max(state.anchor, state.line)
            table.insert(rows, reviewLine { line = line, selected = selected, msg = { line = i } })
        end
        if state.line then
            local note = selection(state)
            field, value, placeholder = note.key, state.notes[note.key] or "", "Comment on " .. note.range:lower()
            controls = ui.row {
                align = "center", gap = "normal",
                ui.button { "Clear", msg = "clear", variant = "ghost" },
                ui.text { note.range },
                ui.button { "Add comment", msg = "save", disabled = not value:match("%S") },
            }
        else
            table.insert(rows, ui.text { "Select a line, then another to extend the range." })
        end
    end
    return ui.column {
        grow = true, gap = "normal", style = { padding = 18, background = "background" },
        ui.row {
            align = "center", gap = "small",
            state.page ~= "chat" and ui.button { "Back", msg = "back" },
            ui.column { grow = true, ui.text { title, weight = "medium" } },
            ui.button { "Reset", msg = "reset" },
        },
        ui.text { review.project .. " · " .. review.branch .. " · Simulated", size = "small" },
        ui.column { grow = true, scroll = true, gap = "normal", table.unpack(rows) },
        controls,
        field and composer { id = field, value = value, placeholder = placeholder, change = "edit", submit = "send", send = "send" },
        state.page == "chat" and footer { model = review.model, effort = review.effort },
    }
end

return mod {
    window = { size = { width = 640, height = 780 } },
    init = fresh, update = update, view = view,
}
