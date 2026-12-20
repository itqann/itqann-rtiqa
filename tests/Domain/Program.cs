using System;
using System.Threading;
using System.Threading.Tasks;
using Rtiqa.World.Core;

static class Program
{
    private static int passed, failed;
    static void Require(bool condition) { if(!condition)throw new Exception("assertion failed"); }
    static void Test(string name,Action check)
    {
        try { check();passed++;Console.WriteLine("PASS "+name); }
        catch(Exception error){failed++;Console.Error.WriteLine("FAIL "+name+": "+error.Message);}
    }
    static TrainingMission Filled()
    {
        var mission=new TrainingMission();
        foreach(var item in TrainingCatalog.Items){Require(mission.SetPosition(item.Position));Require(mission.TryCollect(item.Id));}
        return mission;
    }
    private sealed class ProfileTransport : IAccountProfileTransport
    {
        private readonly string id;
        public string Path;
        public ProfileTransport(string id){this.id=id;}
        public Task<string> GetUserIdAsync(string relativePath,CancellationToken token)
        { token.ThrowIfCancellationRequested();Path=relativePath;return Task.FromResult(id); }
    }
    static int Main()
    {
        Test("fresh progress",()=>{var m=new TrainingMission();Require(m.InventoryCount==0&&m.PracticeXp==0&&!m.Complete);});
        Test("invalid position rejected",()=>{var m=new TrainingMission();Require(!m.SetPosition(new WorldPoint(float.NaN,0)));Require(!m.SetPosition(new WorldPoint(20,0)));Require(m.Position.Z==12);});
        Test("remote pickup rejected",()=>{var m=new TrainingMission();Require(!m.TryCollect("notebook")&&!m.TryCollect("unknown"));});
        Test("nearby pickup awarded once",()=>{var m=new TrainingMission();m.SetPosition(TrainingCatalog.Items[0].Position);Require(m.TryCollect("notebook")&&!m.TryCollect("notebook")&&m.PracticeXp==25);});
        Test("station without tools denied",()=>{var m=new TrainingMission();m.SetPosition(TrainingCatalog.Station);Require(!m.CanSolve&&!m.TrySolve(TrainingCatalog.CorrectAnswerId));});
        Test("full inventory cannot solve away from station",()=>{var m=Filled();m.SetPosition(TrainingCatalog.Start);Require(!m.CanSolve&&!m.TrySolve(TrainingCatalog.CorrectAnswerId));});
        Test("wrong answer denied",()=>{var m=Filled();m.SetPosition(TrainingCatalog.Station);Require(m.CanSolve&&!m.TrySolve("open-circuit")&&m.PracticeXp==100);});
        Test("correct answer completes once",()=>{var m=Filled();m.SetPosition(TrainingCatalog.Station);Require(m.TrySolve(TrainingCatalog.CorrectAnswerId)&&m.Complete&&m.PracticeXp==200&&!m.TrySolve(TrainingCatalog.CorrectAnswerId));});
        Test("save round-trip",()=>{var m=Filled();m.SetPosition(TrainingCatalog.Station);m.TrySolve(TrainingCatalog.CorrectAnswerId);var restored=TrainingMission.Restore(m.Snapshot());Require(restored.Complete&&restored.PracticeXp==200&&restored.Position.Z==-12);});
        Test("corrupt version denied",()=>Require(TrainingMission.Restore(new PracticeSnapshot{version=99}).PracticeXp==0));
        Test("foreign mission denied",()=>Require(TrainingMission.Restore(new PracticeSnapshot{missionId="other",inventory=new[]{"notebook"}}).PracticeXp==0));
        Test("unknown item denied",()=>Require(TrainingMission.Restore(new PracticeSnapshot{inventory=new[]{"unknown"}}).PracticeXp==0));
        Test("duplicate item denied",()=>Require(TrainingMission.Restore(new PracticeSnapshot{inventory=new[]{"pencil","pencil"}}).PracticeXp==0));
        Test("incomplete reward denied",()=>{var m=TrainingMission.Restore(new PracticeSnapshot{inventory=new[]{"wire"},complete=true});Require(!m.Complete&&m.PracticeXp==25);});
        Test("invalid coordinates denied",()=>Require(TrainingMission.Restore(new PracticeSnapshot{x=float.PositiveInfinity,inventory=new[]{"wire"}}).PracticeXp==0));
        Test("snapshot mutation is isolated",()=>{var m=Filled();var snap=m.Snapshot();snap.inventory[0]="fake";Require(m.HasItem("notebook")&&m.InventoryCount==4);});
        Test("null save restores clean state",()=>Require(TrainingMission.Restore(null).PracticeXp==0));
        Test("empty account ID rejected",()=>{try{new AccountIdentity("");}catch(ArgumentException){return;}throw new Exception("expected rejection");});
        Test("account service reuses approved profile path",()=>{
            var transport=new ProfileTransport("59a0e7f6-6537-443d-8042-1f4f0b5cf1b0");
            var account=new RtiqaAccountService(transport).GetAuthenticatedAccountAsync(CancellationToken.None).GetAwaiter().GetResult();
            Require(transport.Path=="/api/v1/auth/me"&&account.UserId=="59a0e7f6-6537-443d-8042-1f4f0b5cf1b0");
        });
        Test("account service rejects invalid identity",()=>{
            try{new RtiqaAccountService(new ProfileTransport("not-an-account")).GetAuthenticatedAccountAsync(CancellationToken.None).GetAwaiter().GetResult();}
            catch(InvalidOperationException){return;}throw new Exception("expected rejection");
        });
        Test("cancelled account call never reaches transport",()=>{
            var transport=new ProfileTransport("59a0e7f6-6537-443d-8042-1f4f0b5cf1b0");using var cancel=new CancellationTokenSource();cancel.Cancel();
            try{new RtiqaAccountService(transport).GetAuthenticatedAccountAsync(cancel.Token).GetAwaiter().GetResult();}
            catch(OperationCanceledException){Require(transport.Path==null);return;}throw new Exception("expected cancellation");
        });
        Console.WriteLine($"{passed} passed, {failed} failed");return failed==0?0:1;
    }
}
