package com.darvinflowx.stickeraudiostudio;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

public class MainActivity extends Activity {
    private LinearLayout list;
    @Override protected void onCreate(Bundle state){super.onCreate(state);showUi();handleImport(getIntent());}
    @Override protected void onNewIntent(Intent intent){super.onNewIntent(intent);setIntent(intent);handleImport(intent);renderPacks();}
    private void showUi(){
        LinearLayout root=new LinearLayout(this);root.setOrientation(LinearLayout.VERTICAL);root.setPadding(28,32,28,24);root.setBackgroundColor(0xff10131c);
        TextView title=new TextView(this);title.setText("STICKER AUDIO STUDIO");title.setTextSize(22);title.setTextColor(0xffb9f36b);title.setGravity(Gravity.CENTER);root.addView(title);
        TextView subtitle=new TextView(this);subtitle.setText("Paquetes animados con audio · Importa un paquete ZIP desde la web y agrégalo a WhatsApp.");subtitle.setTextColor(0xffe7eaf0);subtitle.setTextSize(14);subtitle.setPadding(0,18,0,22);root.addView(subtitle);
        Button refresh=new Button(this);refresh.setText("Actualizar colección");refresh.setOnClickListener(v->renderPacks());root.addView(refresh);
        ScrollView scroll=new ScrollView(this);list=new LinearLayout(this);list.setOrientation(LinearLayout.VERTICAL);scroll.addView(list);root.addView(scroll,new LinearLayout.LayoutParams(-1,0,1));
        setContentView(root);renderPacks();
    }
    private void handleImport(Intent intent){
        if(intent==null)return;Uri uri=intent.getData();
        if(uri==null&&Intent.ACTION_SEND.equals(intent.getAction())){Object x=intent.getParcelableExtra(Intent.EXTRA_STREAM);if(x instanceof Uri)uri=(Uri)x;}
        if(uri==null)return;
        try{importZip(uri);Toast.makeText(this,"Paquete importado. Ya puedes agregarlo a WhatsApp.",Toast.LENGTH_LONG).show();renderPacks();}
        catch(Exception e){Toast.makeText(this,"No se pudo importar: "+e.getMessage(),Toast.LENGTH_LONG).show();}
    }
    private void importZip(Uri uri)throws Exception{
        File temp=new File(getCacheDir(),"incoming.zip");
        try(InputStream in=getContentResolver().openInputStream(uri);FileOutputStream out=new FileOutputStream(temp)){if(in==null)throw new Exception("No se pudo leer el archivo.");byte[] b=new byte[8192];int n;while((n=in.read(b))>0)out.write(b,0,n);}
        File staging=new File(getCacheDir(),"staging");deleteTree(staging);staging.mkdirs();
        try(ZipInputStream zin=new ZipInputStream(new java.io.FileInputStream(temp))){
            ZipEntry e;byte[] b=new byte[8192];long total=0;while((e=zin.getNextEntry())!=null){String name=e.getName();if(e.isDirectory())continue;if(name.startsWith("/")||name.contains("..")||name.contains("\\"))throw new Exception("El ZIP contiene una ruta no válida.");File out=new File(staging,name);File parent=out.getParentFile();if(parent!=null)parent.mkdirs();try(FileOutputStream os=new FileOutputStream(out)){int n;while((n=zin.read(b))>0){total+=n;if(total>20L*1024*1024)throw new Exception("El paquete supera 20 MB descomprimido.");os.write(b,0,n);}}zin.closeEntry();}
        }
        JSONObject root=new JSONObject(PackStore.read(new File(staging,"contents.json")));JSONArray packs=root.getJSONArray("sticker_packs");if(packs.length()!=1)throw new Exception("El paquete debe contener exactamente un conjunto.");
        JSONObject p=packs.getJSONObject(0);String id=p.getString("identifier");if(!id.matches("[A-Za-z0-9_. -]{1,128}"))throw new Exception("Identificador no válido.");
        JSONArray stickers=p.getJSONArray("stickers");if(stickers.length()<3||stickers.length()>30)throw new Exception("WhatsApp exige de 3 a 30 stickers.");
        if(!p.optBoolean("animated_sticker_pack",false))throw new Exception("El paquete debe ser animado.");
        String tray=p.getString("tray_image_file");checkFile(staging,tray,50*1024);
        for(int i=0;i<stickers.length();i++){JSONObject s=stickers.getJSONObject(i);String image=s.getString("image_file"),sound=s.getString("sound_file");checkFile(staging,image,500*1024);if(!image.endsWith(".webp"))throw new Exception("Cada animación debe ser WebP.");if(!(sound.endsWith(".m4a")||sound.endsWith(".opus")))throw new Exception("Audio incompatible.");checkFile(staging,sound,1000000);}
        File dest=new File(new File(getFilesDir(),"packs"),id);deleteTree(dest);dest.mkdirs();copyTree(staging,dest);temp.delete();deleteTree(staging);
    }
    private void checkFile(File root,String name,long max)throws Exception{if(name.contains("/")||name.contains(".."))throw new Exception("Nombre de archivo no válido.");File f=new File(root,name);if(!f.isFile()||f.length()==0||f.length()>max)throw new Exception("Archivo ausente o supera el tamaño permitido: "+name);}
    private void copyTree(File from,File to)throws Exception{File[] files=from.listFiles();if(files==null)return;for(File f:files){File d=new File(to,f.getName());if(f.isDirectory()){d.mkdirs();copyTree(f,d);}else try(InputStream in=new java.io.FileInputStream(f);FileOutputStream out=new FileOutputStream(d)){byte[] b=new byte[8192];int n;while((n=in.read(b))>0)out.write(b,0,n);}}}
    private void deleteTree(File f){if(f==null||!f.exists())return;if(f.isDirectory()){File[] c=f.listFiles();if(c!=null)for(File x:c)deleteTree(x);}f.delete();}
    private void renderPacks(){
        if(list==null)return;list.removeAllViews();java.util.List<PackStore> packs=PackStore.all(this);
        if(packs.isEmpty()){TextView empty=new TextView(this);empty.setText("No hay paquetes todavía. En la web crea al menos 3 stickers animados con audio y compártelos con esta aplicación.");empty.setTextColor(0xffc4cad4);empty.setPadding(0,28,0,20);list.addView(empty);return;}
        for(PackStore p:packs){LinearLayout card=new LinearLayout(this);card.setOrientation(LinearLayout.VERTICAL);card.setPadding(16,18,16,18);card.setBackgroundColor(0xff202735);LinearLayout.LayoutParams cp=new LinearLayout.LayoutParams(-1,-2);cp.setMargins(0,12,0,0);list.addView(card,cp);
            TextView name=new TextView(this);name.setText(p.name+" · "+p.stickers.length()+" stickers");name.setTextColor(0xffb9f36b);name.setTextSize(16);card.addView(name);
            TextView info=new TextView(this);info.setText("Animados · sonido individual en cada sticker");info.setTextColor(0xffe0e4eb);info.setPadding(0,8,0,12);card.addView(info);
            Button add=new Button(this);add.setText("Agregar paquete a WhatsApp");add.setOnClickListener(v->addToWhatsApp(p));card.addView(add);
        }
    }
    private void addToWhatsApp(PackStore p){
        Intent i=new Intent("com.whatsapp.intent.action.ENABLE_STICKER_PACK");
        i.putExtra("sticker_pack_id",p.id);i.putExtra("sticker_pack_authority",BuildConfig.CONTENT_PROVIDER_AUTHORITY);i.putExtra("sticker_pack_name",p.name);
        try{startActivityForResult(i,101);}catch(ActivityNotFoundException e){Toast.makeText(this,"No se encontró WhatsApp. Instala o actualiza WhatsApp y vuelve a intentarlo.",Toast.LENGTH_LONG).show();}
    }
}
