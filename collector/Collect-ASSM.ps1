param([string]$ConfigPath=(Join-Path $PSScriptRoot 'collector.local.json'),[switch]$TestConnectionOnly,[switch]$ReceiverOnly)
$ErrorActionPreference='Stop'
$config=Get-Content -LiteralPath $ConfigPath -Raw | ConvertFrom-Json
$root=Split-Path -Parent $ConfigPath
$stateDir=Join-Path $root 'state'; $outbox=Join-Path $root 'outbox'
New-Item -ItemType Directory -Path $stateDir,$outbox -Force | Out-Null
$lock=$null; $connection=$null
function Save-JsonAtomic($Value,[string]$Path) {
 $temporary=$Path+'.tmp'
 [IO.File]::WriteAllText($temporary,($Value | ConvertTo-Json -Depth 12 -Compress),(New-Object Text.UTF8Encoding($false)))
 Move-Item -LiteralPath $temporary -Destination $Path -Force
}
if(-not ('AksharaPinnedTransport' -as [type])) {
 Add-Type -TypeDefinition @'
using System;
using System.Net;
using System.IO;
using System.Text;
using System.Security.Cryptography;
public static class AksharaPinnedTransport {
 public static string Send(string address,string pin,string token,string body) {
  var uri=new Uri(address);
  if(uri.Scheme!="https")throw new Exception("Collector requires HTTPS.");
  ServicePointManager.SecurityProtocol=SecurityProtocolType.Tls12;
  var request=(HttpWebRequest)WebRequest.Create(uri);
  request.Proxy=null;request.AllowAutoRedirect=false;request.Timeout=30000;request.ReadWriteTimeout=30000;
  request.ServerCertificateValidationCallback=(sender,cert,chain,errors)=>{
   if(cert==null)return false;
   using(var checkedCert=new System.Security.Cryptography.X509Certificates.X509Certificate2(cert))if(DateTime.UtcNow<checkedCert.NotBefore.ToUniversalTime()||DateTime.UtcNow>checkedCert.NotAfter.ToUniversalTime())return false;
   using(var sha=SHA256.Create())return BitConverter.ToString(sha.ComputeHash(cert.GetRawCertData())).Replace("-","").Equals(pin,StringComparison.OrdinalIgnoreCase);
  };
  request.Method=String.IsNullOrEmpty(body)?"GET":"POST";
  if(!String.IsNullOrEmpty(token))request.Headers["Authorization"]="Bearer "+token;
  if(!String.IsNullOrEmpty(body)){byte[] bytes=Encoding.UTF8.GetBytes(body);request.ContentType="application/json";request.ContentLength=bytes.Length;using(var stream=request.GetRequestStream())stream.Write(bytes,0,bytes.Length);}
  using(var response=(HttpWebResponse)request.GetResponse())using(var reader=new StreamReader(response.GetResponseStream(),Encoding.UTF8))return reader.ReadToEnd();
 }
}
'@
}
function Send-Pending {
 foreach($file in @(Get-ChildItem -LiteralPath $outbox -Filter '*.json' -File | Sort-Object Name)) {
  $body=[IO.File]::ReadAllText($file.FullName);$batch=$body | ConvertFrom-Json
  $answer=[AksharaPinnedTransport]::Send(($config.receiver_url.TrimEnd('/')+'/v1/collect/assm'),$config.certificate_sha256,$config.token,$body) | ConvertFrom-Json
  if(-not $answer.ok -or $answer.batch_id -ne $batch.batch_id -or $answer.source_id -ne 'assm-prime-21'){throw 'Receiver did not acknowledge this exact batch. File retained.'}
  $script:inserted+=[int]$answer.new_punches;$script:duplicates+=[int]$answer.duplicates;$script:held+=[int]$answer.held
  Remove-Item -LiteralPath $file.FullName -Force
 }
}
$attempt=(Get-Date).ToUniversalTime().ToString('o');$script:inserted=0;$script:duplicates=0;$script:held=0
try {
 $lock=[IO.File]::Open((Join-Path $stateDir 'collector.lock'),[IO.FileMode]::OpenOrCreate,[IO.FileAccess]::ReadWrite,[IO.FileShare]::None)
 if($config.source_id -ne 'assm-prime-21' -or $config.sql_database -ne 'PrimeERP_ASSM'){throw 'This collector is restricted to ASSM Prime unit 21.'}
 $health=[AksharaPinnedTransport]::Send(($config.receiver_url.TrimEnd('/')+'/health'),$config.certificate_sha256,$null,$null) | ConvertFrom-Json
 if(-not $health.ok -or $health.service -ne 'akshara-punch-receiver'){throw 'Unexpected receiver service.'}
 if($ReceiverOnly){Write-Output 'Pinned HTTPS receiver connection succeeded. No SQL read, punch import or cursor update performed.';return}
 Add-Type -AssemblyName System.Data
 $builder=New-Object Data.SqlClient.SqlConnectionStringBuilder
 $builder['Data Source']=$config.sql_server;$builder['Initial Catalog']='PrimeERP_ASSM';$builder['Integrated Security']=$true;$builder['Connect Timeout']=10;$builder['Application Name']='Akshara React ASSM read-only collector'
 if($config.sql_credential_file){$credential=Import-Clixml -LiteralPath (Join-Path $root $config.sql_credential_file);$builder['Integrated Security']=$false;$builder['User ID']=$credential.UserName;$builder['Password']=$credential.GetNetworkCredential().Password}
 $connection=New-Object Data.SqlClient.SqlConnection($builder.ConnectionString);$connection.Open()
 $clock=$connection.CreateCommand();$clock.CommandText='SELECT GETDATE()';$cutoff=[datetime]$clock.ExecuteScalar()
 if($TestConnectionOnly){Write-Output 'Pinned HTTPS receiver and source SQL connection succeeded. No punches or cursor changed.';return}
 Send-Pending
 $cursorFile=Join-Path $stateDir 'cursor.json';$start=[datetime]::ParseExact('2026-11-01','yyyy-MM-dd',[Globalization.CultureInfo]::InvariantCulture)
 $since=$start
 if(Test-Path -LiteralPath $cursorFile){$cursor=Get-Content -LiteralPath $cursorFile -Raw | ConvertFrom-Json;$since=[datetime]::ParseExact($cursor.source_cutoff,'yyyy-MM-dd HH:mm:ss.fff',[Globalization.CultureInfo]::InvariantCulture).AddHours(-48);if($since -lt $start){$since=$start}}
 $command=$connection.CreateCommand();$command.CommandTimeout=120
 $command.CommandText=@'
SELECT RTRIM(unitcode) unitcode,RTRIM(empcode) empcode,punchtime,attndt,RTRIM(inout) inout,RTRIM(machip) machip,RTRIM(shiftcode) shiftcode,RTRIM(shiftcode_act) shiftcode_act
FROM dbo.hr_card_reader_data_21
WHERE unitcode='21' AND punchtime>=@start
 AND ((punchtime>=@since AND punchtime<@cutoff)
   OR (entddt>=@since AND entddt<@cutoff)
   OR (lmoddt>=@since AND lmoddt<@cutoff))
ORDER BY punchtime,empcode,machip,inout;
'@
 foreach($parameter in @(@('@start',$start),@('@since',$since),@('@cutoff',$cutoff))){[void]$command.Parameters.Add($parameter[0],[Data.SqlDbType]::DateTime);$command.Parameters[$parameter[0]].Value=$parameter[1]}
 $table=New-Object Data.DataTable;$reader=$command.ExecuteReader();try{$table.Load($reader)}finally{$reader.Dispose()}
 $latestCommand=$connection.CreateCommand();$latestCommand.CommandText="SELECT MAX(punchtime) FROM dbo.hr_card_reader_data_21 WHERE unitcode='21'";$latest=$latestCommand.ExecuteScalar()
 $latestText='';if($latest -is [datetime]){$latestText=$latest.ToString('yyyy-MM-dd HH:mm:ss.fff')}
 $events=New-Object 'Collections.Generic.List[object]'
 foreach($row in $table.Rows){
  $record=[ordered]@{source_database='PrimeERP_ASSM';source_table='hr_card_reader_data_21'}
  foreach($column in @('unitcode','empcode','punchtime','attndt','inout','machip','shiftcode','shiftcode_act')){if($row[$column] -is [DBNull]){$record[$column]=''}elseif($row[$column] -is [datetime]){$record[$column]=$row[$column].ToString('yyyy-MM-dd HH:mm:ss.fff')}else{$record[$column]=([string]$row[$column]).Trim()}}
  $events.Add([pscustomobject]$record)
 }
 $cutoffText=$cutoff.ToString('yyyy-MM-dd HH:mm:ss.fff')
 for($offset=0;$offset -lt [Math]::Max(1,$events.Count);$offset+=1000){
  $count=[Math]::Min(1000,$events.Count-$offset);$batchRows=@();if($count -gt 0){$batchRows=@($events.GetRange($offset,$count).ToArray())}
  $batch=[ordered]@{source_id='assm-prime-21';batch_id=[guid]::NewGuid().ToString();source_cutoff=$cutoffText;source_latest_punch=$latestText;rows=$batchRows}
  Save-JsonAtomic $batch (Join-Path $outbox ($batch.batch_id+'.json'))
 }
 Send-Pending
 Save-JsonAtomic @{source_cutoff=$cutoffText} $cursorFile
 Save-JsonAtomic @{status='Delivered';last_attempt=$attempt;last_success=(Get-Date).ToUniversalTime().ToString('o');source_cutoff=$cutoffText;source_latest_punch=$latestText;new_punches=$script:inserted;duplicates=$script:duplicates;held=$script:held;pending_batches=0} (Join-Path $stateDir 'status.json')
 Write-Output ('Delivered | New: '+$script:inserted+' | Duplicate: '+$script:duplicates+' | Review hold: '+$script:held)
}catch{
 $message=$_.Exception.Message
 if($lock){Save-JsonAtomic @{status='Retry pending';last_attempt=$attempt;error=$message;pending_batches=@(Get-ChildItem -LiteralPath $outbox -Filter '*.json' -File).Count} (Join-Path $stateDir 'status.json')}
 Write-Error $message;exit 1
}finally{if($connection){$connection.Dispose()};if($lock){$lock.Dispose()}}
