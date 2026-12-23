on run argv
    set device to item 1 of argv
    if application "Terminal" is running then
        tell application "Terminal"
            repeat with win in windows
                repeat with pane in tabs of win
                    -- A completed tab can still display a recycled tty.
                    if tty of pane is device and (count of processes of pane) > 0 then
                        set selected of pane to true
                        if miniaturized of win then set miniaturized of win to false
                        set index of win to 1
                        activate
                        return
                    end if
                end repeat
            end repeat
        end tell
    end if
    error "Terminal tab no longer available"
end run
