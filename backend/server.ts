import express from "express"
import cors from "cors"
import dotenv from 'dotenv';
import sql from 'mssql'
dotenv.config(); 

const app=express()
app.use(cors())
app.use(express.json())

const dbConfig={
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    server: process.env.DB_SERVER,
    database: process.env.DB_DATABASE,
    port: parseInt(process.env.DB_PORT as string, 10),
    options: {
        encrypt: false,
        trustServerCertificate: true
    }
}

app.post('/api/jobsite', async(req,res)=>{
  const { code, name, qrCode, barCode, active, companies } = req.body;
  try{
    const conn = await sql.connect(dbConfig)
    const result = await conn.request()
    .input('code',sql.VarChar,code)
    .input('name',sql.VarChar,name)
    .input('qr',sql.VarChar,qrCode)
    .input('bar',sql.VarChar,barCode)
    .input('active',sql.Char,active ? "Y" : "N")
    .query(`
        INSERT INTO TblHPCusJobSite (HPCusJobSite_Code,HPCusJobSite_Name,HPCusJobSite_QRCode,HPCusJobSite_BarCode,HPCusJobSite_AcDe_Yn ) 
        OUTPUT INSERTED.HPCusJobSite_Id
        VALUES(@code,@name,@qr,@bar,@active)
      `)

    const siteId = result.recordset[0].HPCusJobSite_Id

    for (const comp of companies){
      await conn.request()
      .input('siteId',sql.Int,siteId)
      .input('compCode',sql.VarChar,comp.code)
      .input('compName',sql.VarChar,comp.name)
      .query(`
        INSERT INTO TblDpApplComCo (HPCusJobSite_Id,HPCusJobSiteCo_Code,HPCusJobSiteCo_Name)
        VALUES(@siteId,@compCode,@compName)
        `)
    }
     res.json({ message: 'Job site created successfully', siteId });
    } catch (err) {
        res.status(500).json({ error: err.message });
  }
}
)


app.get('/api/jobsite',async(req,res)=>{
  try{
    const conn = await sql.connect(dbConfig)
    const sites = await conn.request().query(`SELECT * FROM TblHPCusJobSite`);
     for (const site of sites.recordset) {
            const comps = await conn.request()
                .input('siteId', sql.Int, site.HPCusJobSite_Id)
                .query(`SELECT * FROM TblDpApplComCo WHERE HPCusJobSite_Id = @siteId`);
            site.companies = comps.recordset;
        }
          res.json(sites.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
  }
}
)


app.put('/api/jobsite/:id', async (req, res) => {
    const siteId = parseInt(req.params.id, 10);
    const { code, name, qrCode, barCode, active, companies } = req.body;

    try {
        const conn = await sql.connect(dbConfig);

        await conn.request()
            .input('id', sql.Int, siteId)
            .input('code', sql.VarChar, code)
            .input('name', sql.VarChar, name)
            .input('qr', sql.VarChar, qrCode)
            .input('bar', sql.VarChar, barCode)
            .input('active', sql.Char, active ? "Y" : "N")
            .query(`
                UPDATE TblHPCusJobSite
                SET HPCusJobSite_Code = @code,
                    HPCusJobSite_Name = @name,
                    HPCusJobSite_QRCode = @qr,
                    HPCusJobSite_BarCode = @bar,
                    HPCusJobSite_AcDe_Yn = @active
                WHERE HPCusJobSite_Id = @id
            `);

        res.json({ message: 'Job site updated successfully' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});


app.delete('/api/jobsite/:id', async (req, res) => {
    const siteId = parseInt(req.params.id, 10);
    try {
        const conn = await sql.connect(dbConfig);

        await conn.request()
            .input('siteId', sql.Int, siteId)
            .query(`DELETE FROM TblDpApplComCo WHERE HPCusJobSite_Id = @siteId`);

        await conn.request()
            .input('id', sql.Int, siteId)
            .query(`DELETE FROM TblHPCusJobSite WHERE HPCusJobSite_Id = @id`);

        res.json({ message: 'Job site deleted successfully' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.listen(3000,()=>{
  console.log("server is connected on port 3000");
})