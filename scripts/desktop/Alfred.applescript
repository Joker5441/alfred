-- Alfred desktop app: starts Alfred, opens it in its own window, and stops it when you quit.
property launcher : "LAUNCHER_PATH"

on run
	display notification "Starting Alfred… the first launch can take a minute." with title "Alfred"
	try
		do shell script quoted form of launcher & " start"
	on error errMsg
		display dialog errMsg buttons {"OK"} default button 1 with title "Alfred" with icon caution
		quit
	end try
end run

on reopen
	try
		do shell script quoted form of launcher & " start"
	end try
end reopen

on quit
	try
		do shell script quoted form of launcher & " stop"
	end try
	continue quit
end quit
