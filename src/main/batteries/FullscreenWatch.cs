// Only emit state transitions. No game names, process lists or input polling.
using System;
using System.Runtime.InteropServices;
using System.Threading;

class FullscreenWatch {
    [StructLayout(LayoutKind.Sequential)]
    struct Rect { public int Left, Top, Right, Bottom; }
    [StructLayout(LayoutKind.Sequential)]
    struct Info { public int Size; public Rect Monitor, Work; public int Flags; }
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern IntPtr GetShellWindow();
    [DllImport("user32.dll")] static extern IntPtr GetDesktopWindow();
    [DllImport("user32.dll")] static extern bool GetClientRect(IntPtr hwnd, out Rect rect);
    [DllImport("user32.dll")] static extern int MapWindowPoints(IntPtr src, IntPtr dst, ref Rect rect, uint count);
    [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr hwnd, uint flags);
    [DllImport("user32.dll")] static extern bool GetMonitorInfo(IntPtr monitor, ref Info info);
    [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr context);
    [DllImport("user32.dll")] static extern int GetClassName(IntPtr hwnd, System.Text.StringBuilder name, int size);

    static bool Fullscreen() {
        IntPtr hwnd = GetForegroundWindow();
        if (hwnd == IntPtr.Zero || hwnd == GetShellWindow() || hwnd == GetDesktopWindow()) return false;
        var name = new System.Text.StringBuilder(64);
        GetClassName(hwnd, name, name.Capacity);
        if (name.ToString() == "WorkerW" || name.ToString() == "Progman") return false;
        Rect r;
        Info info = new Info { Size = Marshal.SizeOf(typeof(Info)) };
        if (!GetClientRect(hwnd, out r) || !GetMonitorInfo(MonitorFromWindow(hwnd, 2), ref info)) return false;
        MapWindowPoints(hwnd, IntPtr.Zero, ref r, 2);
        Rect m = info.Monitor;
        return r.Left <= m.Left && r.Top <= m.Top && r.Right >= m.Right && r.Bottom >= m.Bottom;
    }

    static void Main() {
        try { SetProcessDpiAwarenessContext(new IntPtr(-4)); } catch (EntryPointNotFoundException) {}
        var thread = new Thread(() => {
            bool? last = null;
            while (true) {
                bool current = Fullscreen();
                if (last != current) { Console.WriteLine(current ? "1" : "0"); last = current; }
                Thread.Sleep(800);
            }
        });
        thread.IsBackground = true;
        thread.Start();
        Console.ReadLine(); // parent closed its pipe
    }
}
