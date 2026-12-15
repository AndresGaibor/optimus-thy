import importlib.util
import pathlib
import subprocess
import tempfile
import unittest
spec=importlib.util.spec_from_file_location("receipt",pathlib.Path(__file__).with_name("verification-receipt.py"))
m=importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
class FingerprintTest(unittest.TestCase):
    def test_source_changes(self):
        with tempfile.TemporaryDirectory() as d:
            root=pathlib.Path(d)
            def git(*a):subprocess.run(["git","-C",d,*a],check=True,stdout=subprocess.DEVNULL)
            git("init","-q");(root/"frontend").mkdir()
            f=root/"frontend/a.ts";f.write_text("export const a=1;")
            (root/".gitignore").write_text(".cache/\n")
            git("add",".");git("-c","user.name=Test","-c","user.email=test@example.invalid","commit","-qm","fixture")
            base=m.snapshot("frontend",root)
            self.assertEqual(base,m.snapshot("frontend",root))
            f.write_text("export const a=2;")
            self.assertNotEqual(base,m.snapshot("frontend",root))
            f.write_text("export const a=1;")
            self.assertEqual(base,m.snapshot("frontend",root))
            x=root/"frontend/new.ts";x.write_text("export {}")
            self.assertNotEqual(base,m.snapshot("frontend",root))
            x.unlink();self.assertEqual(base,m.snapshot("frontend",root))
            cache=root/"frontend/.cache";cache.mkdir();(cache/"tmp").write_text("ignored")
            self.assertEqual(base,m.snapshot("frontend",root))
            f.unlink();self.assertNotEqual(base,m.snapshot("frontend",root))
if __name__=="__main__":unittest.main()
