// Alfred.exe: starts Alfred on Windows and opens it in its own window.
//
//   Alfred.exe                            The installed app: starts the bundled server, opens Alfred's
//                                         window, and stops the server once the last Alfred window closes.
//   Alfred.exe --project "C:\...\alfred"  The same for a project folder (what `npm run desktop-app` sets up).
//                                         Installs libraries and rebuilds after code changes first.
//   Alfred.exe --install --project "..."  Adds "Alfred" shortcuts to the Desktop and Start menu.
//   Alfred.exe --server                   Starts the server and exits (used by the automated tests).
//   Alfred.exe --stop                     Stops Alfred (used by the uninstaller and the tests).
//
// Logs: %LOCALAPPDATA%\Alfred\App\Logs (installed app) or %LOCALAPPDATA%\Alfred\Project\Logs.
//
// Compiled by scripts/windows/launcher.mjs with the C# compiler built into Windows (.NET Framework 4),
// which only understands C# 5: no $"..." strings, no ?. operator, no => members.

using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("Alfred")]
[assembly: AssemblyProduct("Alfred")]
[assembly: AssemblyDescription("Starts Alfred, a personal operating system (demo)")]
[assembly: AssemblyCompany("Alfred")]

namespace AlfredLauncher
{
    static class Program
    {
        const int Port = 3210;
        static readonly string Url = "http://127.0.0.1:" + Port;

        static string appDir;       // the folder containing Alfred.exe
        static string projectDir;   // set by --project
        static string stateDir;     // %LOCALAPPDATA%\Alfred\App or %LOCALAPPDATA%\Alfred\Project
        static string logDir;
        static string pidFile;
        static string mutexName;
        static string stopEventName;
        static bool quiet;          // never show windows (tests, uninstaller)
        static Form splash;
        static Label splashText;

        [DllImport("user32.dll")]
        static extern bool SetProcessDPIAware();

        [DllImport("kernel32.dll")]
        static extern IntPtr GetStdHandle(int stdHandle);

        [DllImport("kernel32.dll")]
        static extern bool SetHandleInformation(IntPtr handle, int mask, int flags);

        /// Stops the server inheriting this launcher's output handles, which would keep
        /// whatever started Alfred.exe (a script, say) waiting for them to close.
        static void KeepStdHandlesPrivate()
        {
            foreach (int std in new[] { -10, -11, -12 })
            {
                IntPtr handle = GetStdHandle(std);
                if (handle != IntPtr.Zero && handle != new IntPtr(-1)) SetHandleInformation(handle, 1, 0); // HANDLE_FLAG_INHERIT off
            }
        }

        [STAThread]
        static int Main(string[] args)
        {
            string mode = "run";
            for (int i = 0; i < args.Length; i++)
            {
                string arg = args[i].ToLowerInvariant();
                if (arg == "--project" && i + 1 < args.Length) projectDir = Path.GetFullPath(args[++i].Trim().TrimEnd('\\', '"'));
                else if (arg == "--server") mode = "server";
                else if (arg == "--stop") mode = "stop";
                else if (arg == "--install") mode = "install";
            }
            appDir = Path.GetDirectoryName(Application.ExecutablePath);
            string scope = projectDir != null ? "Project" : "App";
            stateDir = Path.Combine(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Alfred"), scope);
            logDir = Path.Combine(stateDir, "Logs");
            pidFile = Path.Combine(stateDir, "server.pid");
            mutexName = @"Local\AlfredLauncher" + scope;
            stopEventName = @"Local\AlfredLauncherStop" + scope;
            quiet = mode != "run";

            try { SetProcessDPIAware(); } catch (Exception) { }
            try { KeepStdHandlesPrivate(); } catch (Exception) { }
            Application.EnableVisualStyles();
            try
            {
                Directory.CreateDirectory(logDir);
                Log("Alfred.exe " + mode + (projectDir != null ? " for " + projectDir : ""));
                switch (mode)
                {
                    case "stop": return Stop() ? 0 : 1;
                    case "server": return EnsureServer() ? 0 : 1;
                    case "install": return InstallShortcuts() ? 0 : 1;
                    default: return Run();
                }
            }
            catch (Exception ex)
            {
                Log("Unexpected error: " + ex);
                Fail("Alfred couldn't start.\n\n" + ex.Message);
                return 1;
            }
            finally
            {
                CloseSplash();
            }
        }

        // ----- Normal start -------------------------------------------------------------------

        static int Run()
        {
            using (Mutex owner = new Mutex(false, mutexName))
            using (EventWaitHandle stopSignal = new EventWaitHandle(false, EventResetMode.ManualReset, stopEventName))
            {
                if (!TryAcquire(owner))
                {
                    // Another Alfred.exe is looking after the server, so just open another window.
                    Log("Alfred is already running; opening another window");
                    if (!WaitUntilUp(projectDir != null ? 600 : 120))
                    {
                        Fail("Alfred is still starting. Please try again in a moment.");
                        return 1;
                    }
                    OpenWindow();
                    return 0;
                }
                try
                {
                    stopSignal.Reset();
                    if (!EnsureServer()) return 1;
                    Process browser = OpenWindow();
                    CloseSplash();
                    WaitForWindows(browser, stopSignal);
                    StopServer();
                    return 0;
                }
                finally
                {
                    owner.ReleaseMutex();
                }
            }
        }

        static bool TryAcquire(Mutex mutex)
        {
            try { return mutex.WaitOne(0); }
            catch (AbandonedMutexException) { return true; } // the previous Alfred.exe closed unexpectedly
        }

        /// Makes sure Alfred's server is running (preparing a project folder first).
        static bool EnsureServer()
        {
            if (projectDir != null && !PrepareProject()) return false;
            if (IsUp())
            {
                Log("The server is already running");
                return true;
            }
            ShowSplash("Starting Alfred…");
            Process server = StartServer();
            if (server == null) return false;
            Stopwatch timer = Stopwatch.StartNew();
            while (timer.Elapsed.TotalSeconds < 120)
            {
                if (IsUp())
                {
                    Log("The server was ready after " + timer.ElapsedMilliseconds + " ms");
                    return true;
                }
                if (server.HasExited)
                {
                    Fail("Alfred's server stopped while starting. If another program is using port " + Port + ", close it and try again." + Details(ServerLog));
                    return false;
                }
                Pump(250);
            }
            KillTree(server.Id);
            Fail("Alfred took too long to start." + Details(ServerLog));
            return false;
        }

        /// Project folder: install libraries and rebuild after code changes, like the macOS app.
        static bool PrepareProject()
        {
            if (!File.Exists(Path.Combine(projectDir, "package.json")))
            {
                Fail("Alfred's project folder wasn't found:\n" + projectDir + "\n\nIf you moved it, open Claude Code in the new folder and run npm run desktop-app again.");
                return false;
            }
            string node = FindNode();
            if (node == null)
            {
                Fail("Alfred needs Node.js. Install the LTS version from nodejs.org, then open Alfred again.");
                return false;
            }
            bool needsInstall = !File.Exists(NextCli);
            if (!needsInstall && !NeedsBuild()) return true;
            if (IsUp()) StopServer(); // never keep serving an older version
            if (needsInstall)
            {
                string npm = Path.Combine(Path.GetDirectoryName(node), @"node_modules\npm\bin\npm-cli.js");
                if (!File.Exists(npm))
                {
                    Fail("Alfred's libraries aren't installed yet. Open Claude Code in the Alfred folder and ask it to run npm install.");
                    return false;
                }
                ShowSplash("Installing Alfred's libraries. This happens once and takes a few minutes…");
                if (!RunLogged(node, Quote(npm) + " install --no-audit --no-fund", "install.log"))
                {
                    Fail("Installing Alfred's libraries failed." + Details(Path.Combine(logDir, "install.log")));
                    return false;
                }
            }
            bool firstBuild = !File.Exists(Path.Combine(projectDir, @".next\BUILD_ID"));
            ShowSplash(firstBuild ? "Preparing Alfred for the first time. This takes a minute or two…" : "Updating Alfred with your latest changes. This takes a minute or two…");
            if (!RunLogged(node, Quote(NextCli) + " build", "build.log"))
            {
                Fail("Alfred couldn't be updated with the latest changes. Open Claude Code in the Alfred folder and ask it to run npm run build and fix the errors." + Details(Path.Combine(logDir, "build.log")));
                return false;
            }
            return true;
        }

        /// True when the code has changed since the last build (or there is no build yet).
        static bool NeedsBuild()
        {
            string buildId = Path.Combine(projectDir, @".next\BUILD_ID");
            if (!File.Exists(buildId)) return true;
            DateTime built = File.GetLastWriteTimeUtc(buildId);
            foreach (string name in new[] { "package.json", "package-lock.json", "next.config.ts", "tsconfig.json" })
            {
                string file = Path.Combine(projectDir, name);
                if (File.Exists(file) && File.GetLastWriteTimeUtc(file) > built) return true;
            }
            foreach (string name in new[] { "src", "public" })
            {
                string folder = Path.Combine(projectDir, name);
                if (!Directory.Exists(folder)) continue;
                foreach (string file in Directory.GetFiles(folder, "*", SearchOption.AllDirectories))
                {
                    if (File.GetLastWriteTimeUtc(file) > built) return true;
                }
            }
            return false;
        }

        static Process StartServer()
        {
            string exe;
            string arguments;
            string workDir;
            if (projectDir != null)
            {
                exe = FindNode();
                if (exe == null)
                {
                    Fail("Alfred needs Node.js. Install the LTS version from nodejs.org, then open Alfred again.");
                    return null;
                }
                string preload = Path.Combine(projectDir, @"scripts\windows\alfred-log.cjs");
                arguments = (File.Exists(preload) ? "-r " + Quote(preload) + " " : "") + Quote(NextCli) + " start -p " + Port + " -H 127.0.0.1";
                workDir = projectDir;
            }
            else
            {
                exe = BundledNode;
                string entry = Path.Combine(appDir, "alfred-server.cjs");
                if (!File.Exists(exe) || !File.Exists(entry))
                {
                    Fail("Some of Alfred's files are missing. Please reinstall Alfred.");
                    return null;
                }
                arguments = Quote(entry);
                workDir = appDir;
            }
            ProcessStartInfo info = new ProcessStartInfo(exe, arguments);
            info.WorkingDirectory = workDir;
            info.UseShellExecute = false;
            info.CreateNoWindow = true;
            PrepareEnvironment(info, exe);
            info.EnvironmentVariables["PORT"] = Port.ToString();
            info.EnvironmentVariables["HOSTNAME"] = "127.0.0.1";
            info.EnvironmentVariables["NODE_ENV"] = "production";
            info.EnvironmentVariables["ALFRED_LOG_FILE"] = ServerLog;
            Process server = Process.Start(info);
            File.WriteAllText(pidFile, server.Id.ToString());
            Log("Started the server (process " + server.Id + "): " + exe + " " + arguments);
            return server;
        }

        static void PrepareEnvironment(ProcessStartInfo info, string node)
        {
            info.EnvironmentVariables["NEXT_TELEMETRY_DISABLED"] = "1";
            info.EnvironmentVariables["NO_COLOR"] = "1";
            info.EnvironmentVariables.Remove("ALFRED_STANDALONE");
            string path = info.EnvironmentVariables["PATH"] ?? "";
            info.EnvironmentVariables["PATH"] = Path.GetDirectoryName(node) + ";" + path;
        }

        /// Runs a command for a project folder, writing its output to a log file.
        static bool RunLogged(string exe, string arguments, string logName)
        {
            string logPath = Path.Combine(logDir, logName);
            Log("Running " + exe + " " + arguments);
            using (StreamWriter log = new StreamWriter(logPath, false, new UTF8Encoding(false)))
            using (Process process = new Process())
            {
                log.AutoFlush = true;
                process.StartInfo = new ProcessStartInfo(exe, arguments);
                process.StartInfo.WorkingDirectory = projectDir;
                process.StartInfo.UseShellExecute = false;
                process.StartInfo.CreateNoWindow = true;
                process.StartInfo.RedirectStandardOutput = true;
                process.StartInfo.RedirectStandardError = true;
                PrepareEnvironment(process.StartInfo, exe);
                DataReceivedEventHandler write = delegate(object sender, DataReceivedEventArgs e)
                {
                    if (e.Data != null) lock (log) log.WriteLine(e.Data);
                };
                process.OutputDataReceived += write;
                process.ErrorDataReceived += write;
                process.Start();
                process.BeginOutputReadLine();
                process.BeginErrorReadLine();
                while (!process.WaitForExit(250)) Pump(0);
                process.WaitForExit(); // let the last of the output arrive
                Log(logName + ": exit code " + process.ExitCode);
                return process.ExitCode == 0;
            }
        }

        // ----- The window ---------------------------------------------------------------------

        static Process OpenWindow()
        {
            string browser = FindBrowser();
            if (browser == null)
            {
                Log("Edge and Chrome weren't found; opening the default browser");
                Process.Start(Url);
                return null;
            }
            string profile = Path.Combine(stateDir, "Browser");
            Directory.CreateDirectory(profile);
            ProcessStartInfo info = new ProcessStartInfo(browser, "--app=" + Url + " --user-data-dir=" + Quote(profile) +
                " --no-first-run --no-default-browser-check --hide-crash-restore-bubble --disable-background-mode");
            info.UseShellExecute = false;
            Log("Opening Alfred's window with " + browser);
            return Process.Start(info);
        }

        /// Waits until every Alfred window has closed, or until --stop asks this launcher to finish.
        static void WaitForWindows(Process browser, EventWaitHandle stopSignal)
        {
            if (browser == null)
            {
                // An ordinary browser tab: there's no way to tell when it closes, so ask.
                MessageBox.Show("Alfred is open in your web browser.\n\nClick OK when you've finished, to stop Alfred.", "Alfred", MessageBoxButtons.OK, MessageBoxIcon.Information);
                return;
            }
            // Edge and Chrome hold this file open while any window using the profile is open.
            string lockFile = Path.Combine(Path.Combine(stateDir, "Browser"), "lockfile");
            int closedChecks = 0;
            while (closedChecks < 3)
            {
                bool open = !browser.HasExited || File.Exists(lockFile);
                closedChecks = open ? 0 : closedChecks + 1;
                if (stopSignal.WaitOne(1000))
                {
                    Log("Asked to stop");
                    try { if (!browser.HasExited) browser.CloseMainWindow(); } catch (Exception) { }
                    return;
                }
            }
            Log("Alfred's window was closed");
        }

        static string FindBrowser()
        {
            string[,] browsers = { { "msedge.exe", @"Microsoft\Edge\Application\msedge.exe" }, { "chrome.exe", @"Google\Chrome\Application\chrome.exe" } };
            for (int i = 0; i < browsers.GetLength(0); i++)
            {
                string registered = AppPath(browsers[i, 0]);
                if (registered != null) return registered;
                foreach (Environment.SpecialFolder folder in new[] { Environment.SpecialFolder.ProgramFilesX86, Environment.SpecialFolder.ProgramFiles, Environment.SpecialFolder.LocalApplicationData })
                {
                    string candidate = Path.Combine(Environment.GetFolderPath(folder), browsers[i, 1]);
                    if (File.Exists(candidate)) return candidate;
                }
            }
            return null;
        }

        /// Looks a program up in Windows' "App Paths" registry list.
        static string AppPath(string exe)
        {
            string key = @"SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\" + exe;
            foreach (RegistryHive hive in new[] { RegistryHive.CurrentUser, RegistryHive.LocalMachine })
            {
                foreach (RegistryView view in new[] { RegistryView.Registry64, RegistryView.Registry32 })
                {
                    try
                    {
                        using (RegistryKey root = RegistryKey.OpenBaseKey(hive, view))
                        using (RegistryKey entry = root.OpenSubKey(key))
                        {
                            if (entry == null) continue;
                            string value = entry.GetValue(null) as string;
                            if (!string.IsNullOrEmpty(value))
                            {
                                value = value.Trim().Trim('"');
                                if (File.Exists(value)) return value;
                            }
                        }
                    }
                    catch (Exception) { }
                }
            }
            return null;
        }

        // ----- Stopping -----------------------------------------------------------------------

        static bool Stop()
        {
            try
            {
                using (EventWaitHandle signal = EventWaitHandle.OpenExisting(stopEventName)) signal.Set();
                Log("Asked the running Alfred.exe to finish");
            }
            catch (Exception) { } // no Alfred.exe is running
            bool stopped = StopServer();
            // Let a running Alfred.exe exit, so that its files can be updated or removed.
            using (Mutex owner = new Mutex(false, mutexName))
            {
                bool acquired;
                try { acquired = owner.WaitOne(15000); }
                catch (AbandonedMutexException) { acquired = true; }
                if (acquired) owner.ReleaseMutex();
            }
            Thread.Sleep(500);
            return stopped;
        }

        static bool StopServer()
        {
            int pid = ReadPid();
            if (pid > 0)
            {
                try
                {
                    using (Process process = Process.GetProcessById(pid))
                    {
                        if (IsOurServer(process))
                        {
                            Log("Stopping the server (process " + pid + ")");
                            KillTree(pid);
                            process.WaitForExit(10000);
                        }
                        else Log("Process " + pid + " isn't Alfred's server; leaving it alone");
                    }
                }
                catch (ArgumentException) { }          // it had already stopped
                catch (InvalidOperationException) { }
                TryDelete(pidFile);
            }
            if (projectDir == null) StopBundledServers();
            for (int i = 0; i < 40; i++)
            {
                if (!IsUp()) return true;
                Thread.Sleep(250);
            }
            Log("The server is still answering after being stopped");
            return false;
        }

        /// The installed app: also stops a bundled server whose process number wasn't recorded.
        static void StopBundledServers()
        {
            foreach (Process process in Process.GetProcessesByName("node"))
            {
                try
                {
                    if (SamePath(process.MainModule.FileName, BundledNode))
                    {
                        Log("Stopping Alfred's server (process " + process.Id + ")");
                        KillTree(process.Id);
                    }
                }
                catch (Exception) { }
                finally { process.Dispose(); }
            }
        }

        static bool IsOurServer(Process process)
        {
            try
            {
                string path = process.MainModule.FileName;
                return projectDir == null ? SamePath(path, BundledNode) : Path.GetFileName(path).Equals("node.exe", StringComparison.OrdinalIgnoreCase);
            }
            catch (System.ComponentModel.Win32Exception)
            {
                return process.ProcessName.Equals("node", StringComparison.OrdinalIgnoreCase);
            }
        }

        static void KillTree(int pid)
        {
            try
            {
                ProcessStartInfo info = new ProcessStartInfo(Path.Combine(Environment.SystemDirectory, "taskkill.exe"), "/PID " + pid + " /T /F");
                info.UseShellExecute = false;
                info.CreateNoWindow = true;
                using (Process taskkill = Process.Start(info)) taskkill.WaitForExit(10000);
            }
            catch (Exception ex)
            {
                Log("taskkill failed: " + ex.Message);
            }
        }

        // ----- Shortcuts (npm run desktop-app) -----------------------------------------------

        /// Adds "Alfred" shortcuts to the Desktop and Start menu that open this project folder.
        static bool InstallShortcuts()
        {
            if (projectDir == null || !File.Exists(Path.Combine(projectDir, "package.json")))
            {
                Fail("Use: Alfred.exe --install --project <Alfred's project folder>");
                return false;
            }
            string exe = Application.ExecutablePath;
            Type shellType = Type.GetTypeFromProgID("WScript.Shell");
            object shell = Activator.CreateInstance(shellType);
            try
            {
                foreach (Environment.SpecialFolder place in new[] { Environment.SpecialFolder.DesktopDirectory, Environment.SpecialFolder.Programs })
                {
                    string folder = Environment.GetFolderPath(place);
                    if (string.IsNullOrEmpty(folder)) continue;
                    Directory.CreateDirectory(folder);
                    string path = Path.Combine(folder, "Alfred.lnk");
                    object link = shellType.InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, shell, new object[] { path });
                    try
                    {
                        SetComProperty(link, "TargetPath", exe);
                        SetComProperty(link, "Arguments", "--project " + Quote(projectDir));
                        SetComProperty(link, "WorkingDirectory", projectDir);
                        SetComProperty(link, "IconLocation", exe + ",0");
                        SetComProperty(link, "Description", "Start Alfred");
                        link.GetType().InvokeMember("Save", BindingFlags.InvokeMethod, null, link, null);
                    }
                    finally
                    {
                        Marshal.FinalReleaseComObject(link);
                    }
                    Console.WriteLine(path);
                    Log("Created the shortcut " + path);
                }
            }
            finally
            {
                Marshal.FinalReleaseComObject(shell);
            }
            return true;
        }

        static void SetComProperty(object target, string name, object value)
        {
            target.GetType().InvokeMember(name, BindingFlags.SetProperty, null, target, new object[] { value });
        }

        // ----- Helpers ------------------------------------------------------------------------

        static string BundledNode { get { return Path.Combine(appDir, @"node\node.exe"); } }
        static string NextCli { get { return Path.Combine(projectDir, @"node_modules\next\dist\bin\next"); } }
        static string ServerLog { get { return Path.Combine(logDir, "server.log"); } }

        static bool IsUp()
        {
            try
            {
                HttpWebRequest request = (HttpWebRequest)WebRequest.Create(Url + "/api/health");
                request.Proxy = null;
                request.Timeout = 2000;
                request.ReadWriteTimeout = 2000;
                using (HttpWebResponse response = (HttpWebResponse)request.GetResponse())
                using (StreamReader reader = new StreamReader(response.GetResponseStream()))
                {
                    return response.StatusCode == HttpStatusCode.OK && reader.ReadToEnd().Contains("\"alfred\"");
                }
            }
            catch (Exception)
            {
                return false;
            }
        }

        static bool WaitUntilUp(int seconds)
        {
            Stopwatch timer = Stopwatch.StartNew();
            while (timer.Elapsed.TotalSeconds < seconds)
            {
                if (IsUp()) return true;
                Pump(500);
            }
            return false;
        }

        static string FindNode()
        {
            string found = SearchPath("node.exe");
            if (found != null) return found;
            List<string> candidates = new List<string>();
            candidates.Add(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), @"nodejs\node.exe"));
            candidates.Add(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), @"nodejs\node.exe"));
            string nvm = Environment.GetEnvironmentVariable("NVM_SYMLINK");
            if (!string.IsNullOrEmpty(nvm)) candidates.Add(Path.Combine(nvm, "node.exe"));
            foreach (string candidate in candidates)
            {
                if (File.Exists(candidate)) return candidate;
            }
            return null;
        }

        /// Finds a program on the PATH (this process's, then the saved system and user PATHs).
        static string SearchPath(string file)
        {
            string[] sources = {
                Environment.GetEnvironmentVariable("PATH"),
                Environment.GetEnvironmentVariable("PATH", EnvironmentVariableTarget.Machine),
                Environment.GetEnvironmentVariable("PATH", EnvironmentVariableTarget.User)
            };
            foreach (string source in sources)
            {
                if (string.IsNullOrEmpty(source)) continue;
                foreach (string entry in source.Split(';'))
                {
                    try
                    {
                        string dir = Environment.ExpandEnvironmentVariables(entry.Trim().Trim('"'));
                        if (dir.Length == 0) continue;
                        string candidate = Path.Combine(dir, file);
                        if (File.Exists(candidate)) return candidate;
                    }
                    catch (ArgumentException) { } // a malformed PATH entry
                }
            }
            return null;
        }

        static int ReadPid()
        {
            try
            {
                int pid;
                return int.TryParse(File.ReadAllText(pidFile).Trim(), out pid) ? pid : 0;
            }
            catch (Exception)
            {
                return 0;
            }
        }

        static bool SamePath(string a, string b)
        {
            return string.Equals(Path.GetFullPath(a), Path.GetFullPath(b), StringComparison.OrdinalIgnoreCase);
        }

        static string Quote(string value)
        {
            return "\"" + value + "\"";
        }

        static void TryDelete(string path)
        {
            try { File.Delete(path); } catch (Exception) { }
        }

        /// Keeps the "Starting Alfred" window responsive while waiting.
        static void Pump(int milliseconds)
        {
            if (splash != null) Application.DoEvents();
            if (milliseconds > 0) Thread.Sleep(milliseconds);
        }

        static void ShowSplash(string message)
        {
            if (quiet) return;
            if (splash == null)
            {
                float scale = 1f;
                using (Graphics screen = Graphics.FromHwnd(IntPtr.Zero)) scale = screen.DpiX / 96f;
                splash = new Form();
                splash.Text = "Alfred";
                splash.FormBorderStyle = FormBorderStyle.None;
                splash.StartPosition = FormStartPosition.CenterScreen;
                splash.ClientSize = new Size(Px(440, scale), Px(128, scale));
                splash.BackColor = Color.FromArgb(18, 18, 24);
                splash.ShowInTaskbar = true;
                try { splash.Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch (Exception) { }
                Label title = new Label();
                title.Text = "Alfred";
                title.ForeColor = Color.FromArgb(240, 240, 245);
                title.Font = new Font("Segoe UI Semibold", 16f);
                title.AutoSize = true;
                title.Location = new Point(Px(28, scale), Px(20, scale));
                splashText = new Label();
                splashText.ForeColor = Color.FromArgb(165, 165, 180);
                splashText.Font = new Font("Segoe UI", 10f);
                splashText.Location = new Point(Px(30, scale), Px(66, scale));
                splashText.Size = new Size(Px(390, scale), Px(52, scale));
                splash.Controls.Add(title);
                splash.Controls.Add(splashText);
            }
            splashText.Text = message;
            splash.Show();
            splash.Refresh();
            Application.DoEvents();
        }

        static int Px(int value, float scale)
        {
            return (int)Math.Round(value * scale);
        }

        static void CloseSplash()
        {
            if (splash == null) return;
            splash.Close();
            splash.Dispose();
            splash = null;
        }

        /// Records a problem and, unless running quietly, shows it.
        static void Fail(string message)
        {
            Log("Problem: " + message.Replace("\n", " "));
            Console.Error.WriteLine("Alfred: " + message);
            if (quiet) return;
            CloseSplash();
            MessageBox.Show(message, "Alfred", MessageBoxButtons.OK, MessageBoxIcon.Warning);
        }

        static string Details(string logPath)
        {
            string tail = Tail(logPath, 8);
            return "\n\nDetails: " + logPath + (tail.Length > 0 ? "\n\n" + tail : "");
        }

        /// The last lines of a log file (which the server may still have open).
        static string Tail(string path, int count)
        {
            try
            {
                List<string> lines = new List<string>();
                using (FileStream stream = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))
                using (StreamReader reader = new StreamReader(stream))
                {
                    string line;
                    while ((line = reader.ReadLine()) != null)
                    {
                        if (line.Trim().Length == 0) continue;
                        lines.Add(line.Length > 200 ? line.Substring(0, 200) + "…" : line);
                        if (lines.Count > count) lines.RemoveAt(0);
                    }
                }
                return string.Join("\n", lines.ToArray());
            }
            catch (Exception)
            {
                return "";
            }
        }

        static void Log(string message)
        {
            try
            {
                string file = Path.Combine(logDir, "launcher.log");
                FileInfo existing = new FileInfo(file);
                if (existing.Exists && existing.Length > 1000000) existing.Delete();
                File.AppendAllText(file, DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + " [" + Process.GetCurrentProcess().Id + "] " + message + Environment.NewLine);
            }
            catch (Exception) { }
        }
    }
}
