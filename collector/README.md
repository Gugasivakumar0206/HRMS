# ASSM → local React: five-minute punch collector

Copy this entire folder to a dedicated directory on the ASSM SQL server, for example `D:\ASSM-React-Collector`. Keep `collector.local.json` private: it contains this receiver's ASSM-only ingestion token. Do not paste the token into chat. No Node/Python installation is needed on that server; Windows PowerShell 5.1 and .NET SQL client are used.

## Network first

Destination is the review PC `192.168.31.55:4017`; ASSM server is `192.168.6.200`. UltraViewer does not create this network route. The PC is on a /24 network through 192.168.31.1; the server screenshot uses /18. Being private addresses does not prove reachability. The local SQL-port probe did not connect. Do not change masks/gateways or expose SQL/React to the Internet to fix this.

On ASSM, run:

```powershell
Test-NetConnection 192.168.31.55 -Port 4017
```

If TCP is false, the collector cannot deliver to this PC. Use an existing approved office LAN/VPN route or arrange a scoped VPN with your network administrator. There is no public tunnel in this setup. Local review PC and receiver must remain on, awake and reachable. Reconfigure the endpoint/certificate pin if its IP changes. The self-signed TLS certificate is pinned to this collector, expires after 90 days and is not installed as a system trusted root.

## Connection check and five-minute task

Open PowerShell on the ASSM SQL server:

```powershell
cd 'D:\ASSM-React-Collector'
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Collect-ASSM.ps1 -TestConnectionOnly
```

The test checks the pinned receiver and a read-only SQL connection; it does not import punches or advance the cursor. Default SQL instance is `(local)`, database `PrimeERP_ASSM`, using the current Windows identity. If that identity lacks SELECT, ask the DBA to grant read-only access to `dbo.hr_card_reader_data_21`, using the supplied commented grant template. No Prime jobs, device configuration or SQL credentials are changed by collection.

To test only the encrypted receiver, use `Collect-ASSM.ps1 -ReceiverOnly`. This is useful before SQL permissions are ready. If running commands from Command Prompt, invoke `powershell.exe -NoProfile -Command "Test-NetConnection 192.168.31.55 -Port 4017"`; Test-NetConnection is a PowerShell command, not a CMD command.

Install once after the connection succeeds:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Install-ASSM-Collector.ps1 -Unattended
```

Enter the Windows task account credential on the server. This runs `AksharaReact-ASSM-PunchFetch` every five minutes, including after logoff. Omitting `-Unattended` is an interactive review mode that only runs while the current account is logged on. Add `-UseSqlLogin` if a dedicated SQL login is necessary; enter a read-only SQL credential, protected with Windows DPAPI for this task account on this server. Setup must run as that task identity when storing SQL credentials. Existing tasks with this name are not overwritten. A working vendor Prime collector continues unchanged.

## Verification

```powershell
Get-ScheduledTaskInfo -TaskName 'AksharaReact-ASSM-PunchFetch' |
    Select-Object LastRunTime,LastTaskResult,NextRunTime
Get-Content '.\state\status.json'
```

React → Adisankara → Raw punch history → Refresh status shows collector contact and counts. LastTaskResult 0 by itself is not proof of delivery; confirm a recent receiver contact and latest raw source time. A heartbeat can report zero new rows; it certifies collector-to-receiver contact, not machine health. `Retry pending` retains files under `outbox` for retry. First collection replays punches since November 1; existing CSV events are deduplicated. Subsequent collection uses a 48-hour overlap and source entry/modification timestamps to pick up delayed source inserts. Cursor advances to SQL collection cutoff only after all batches are acknowledged; future punch timestamps never advance it. Do not edit spool/cursor files to skip failed batches.

Only ASSM unit 21 raw events are imported. Exact employee IDs are matched; unmatched IDs, invalid direction and anomalous dates remain held. Source shift codes remain references. Common-shift policy and attendance still require normal approval. This package does not collect HO; that source must be verified separately.

## Local PC startup

From the React app directory on the review PC, run `Start-Local.ps1`, then `Start-PunchReceiver.ps1`. The firewall setup switch is only needed once, as Administrator: `Start-PunchReceiver.ps1 -ConfigureFirewall`. It permits this receiver port from 192.168.6.200 only; React login stays bound to 127.0.0.1:4016. Receiver keys stay on this PC, not in this server package. Stop the receiver process and disable its specifically named firewall rule when the local review is finished.
