#!/usr/bin/env python3
"""Execute the archived, pinned backend class to generate an independent oracle.

Requires a local JDK. Does not contact a provider or alter the backend repository.
"""
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'contracts/backend/SaleLifecycle.java'
HARNESS = r'''
import com.fac.pos.sales.model.SaleLifecycle;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.Map;

public class SaleLifecycleOracle {
    static String key(SaleLifecycle s) {
        return s.payment()+"/"+s.recording()+"/"+s.receipt()+"/"+s.sync();
    }
    static String snapshot(SaleLifecycle s) {
        return "{\"payment\":\""+s.payment()+"\",\"recording\":\""+s.recording()+
            "\",\"receipt\":\""+s.receipt()+"\",\"sync\":\""+s.sync()+"\"}";
    }
    public static void main(String[] args) {
        Map<String,SaleLifecycle> seen = new LinkedHashMap<>();
        var queue = new ArrayList<SaleLifecycle>();
        var initial = SaleLifecycle.initial();
        seen.put(key(initial),initial);
        queue.add(initial);
        var rows = new ArrayList<String>();
        for(int i=0;i<queue.size();i++) {
            var state=queue.get(i);
            var transitions=new ArrayList<String>();
            for(var event:SaleLifecycle.Event.values()) {
                String target="null";
                try {
                    var next=state.advance(event);
                    target="\""+key(next)+"\"";
                    if(!seen.containsKey(key(next))) {seen.put(key(next),next);queue.add(next);}
                } catch(IllegalStateException expected) { }
                transitions.add("\""+event+"\":"+target);
            }
            rows.add("{\"key\":\""+key(state)+"\",\"state\":"+snapshot(state)+
                ",\"phase\":\""+state.phase()+"\",\"transitions\":{"+String.join(",",transitions)+"}}");
        }
        System.out.print("{\"states\":["+String.join(",",rows)+"]}");
    }
}
'''

with tempfile.TemporaryDirectory(prefix='fac-pos-oracle-') as directory:
    workspace = Path(directory)
    harness = workspace / 'SaleLifecycleOracle.java'
    harness.write_text(HARNESS)
    compiler = ['javac'] if shutil.which('javac') else ['java', '-m', 'jdk.compiler/com.sun.tools.javac.Main']
    subprocess.run([*compiler, '-d', directory, str(SOURCE), str(harness)], check=True)
    generated = subprocess.run(['java', '-cp', directory, 'SaleLifecycleOracle'],
                               check=True, text=True, capture_output=True)
    fixture = json.loads(generated.stdout)

fixture['backend'] = {
    'repository': 'kemallaydn/fac-pos-backend',
    'commit': 'f8b7175b9b76a3beba8c38b870289180890c71c6',
    'path': 'src/main/java/com/fac/pos/sales/model/SaleLifecycle.java',
    'sourceSha256': hashlib.sha256(SOURCE.read_bytes()).hexdigest(),
}
destination = ROOT / 'contracts/backend/sale-lifecycle-v1.json'
destination.write_text(json.dumps(fixture, ensure_ascii=False, indent=2) + '\n')
print(f'Generated {len(fixture["states"])} reachable backend states and '
      f'{sum(len(row["transitions"]) for row in fixture["states"])} transition checks.')
