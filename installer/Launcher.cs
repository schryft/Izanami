using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;

internal static class Launcher
{
    [STAThread]
    private static int Main()
    {
        string directory = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "app");
        try
        {
            using (Process.Start(new ProcessStartInfo(Path.Combine(directory, "izanami.exe"))
            {
                WorkingDirectory = directory,
                UseShellExecute = false
            }))
            {
                return 0;
            }
        }
        catch (System.ComponentModel.Win32Exception)
        {
            MessageBox.Show("Não foi possível iniciar o izanami. Verifique a instalação.", "izanami",
                MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }
    }
}
