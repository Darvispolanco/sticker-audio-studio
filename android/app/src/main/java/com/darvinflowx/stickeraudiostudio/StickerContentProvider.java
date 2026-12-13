package com.darvinflowx.stickeraudiostudio;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.UriMatcher;
import android.content.res.AssetFileDescriptor;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.text.TextUtils;
import java.io.File;
import java.io.FileNotFoundException;
import java.util.List;

public class StickerContentProvider extends ContentProvider {
    private static final int METADATA=1, ONE_PACK=2, STICKERS=3, ASSET=4;
    private static final UriMatcher MATCHER = new UriMatcher(UriMatcher.NO_MATCH);
    static {
        String a=BuildConfig.CONTENT_PROVIDER_AUTHORITY;
        MATCHER.addURI(a,"metadata",METADATA);
        MATCHER.addURI(a,"metadata/*",ONE_PACK);
        MATCHER.addURI(a,"stickers/*",STICKERS);
        MATCHER.addURI(a,"stickers_asset/*/*",ASSET);
    }
    @Override public boolean onCreate(){return true;}
    @Override public Cursor query(Uri uri,String[] projection,String selection,String[] selectionArgs,String sortOrder) {
        int match=MATCHER.match(uri);
        if(match==METADATA||match==ONE_PACK){
            MatrixCursor c=new MatrixCursor(PackStore.PACK_COLUMNS);
            List<PackStore> packs=PackStore.all(getContext());
            String only=match==ONE_PACK?uri.getLastPathSegment():null;
            for(PackStore p:packs) if(only==null||only.equals(p.id))
                c.addRow(new Object[]{p.id,p.name,p.publisher,p.tray,null,null,null,null,null,null,p.version,0,p.animated?1:0});
            return c;
        }
        if(match==STICKERS){
            String id=uri.getLastPathSegment(); PackStore p=PackStore.find(getContext(),id);
            MatrixCursor c=new MatrixCursor(PackStore.STICKER_COLUMNS);
            if(p!=null) for(int i=0;i<p.stickers.length();i++){
                org.json.JSONObject s=p.stickers.optJSONObject(i); if(s==null)continue;
                c.addRow(new Object[]{s.optString("image_file"),TextUtils.join(",",toList(s.optJSONArray("emojis"))),s.optString("accessibility_text"),s.optString("sound_file")});
            }
            return c;
        }
        throw new IllegalArgumentException("Unknown sticker URI: "+uri);
    }
    private String[] toList(org.json.JSONArray a){if(a==null)return new String[0];String[] v=new String[a.length()];for(int i=0;i<a.length();i++)v[i]=a.optString(i);return v;}
    @Override public AssetFileDescriptor openAssetFile(Uri uri,String mode) throws FileNotFoundException {
        if(MATCHER.match(uri)!=ASSET) return null;
        List<String> s=uri.getPathSegments(); if(s.size()!=3) return null;
        PackStore p=PackStore.find(getContext(),s.get(1)); if(p==null) return null;
        String name=s.get(2); boolean allowed=name.equals(p.tray);
        for(int i=0;i<p.stickers.length()&&!allowed;i++){org.json.JSONObject x=p.stickers.optJSONObject(i);if(x!=null&&(name.equals(x.optString("image_file"))||name.equals(x.optString("sound_file"))))allowed=true;}
        if(!allowed) return null;
        File f=p.asset(name); if(f==null) return null;
        ParcelFileDescriptor fd=ParcelFileDescriptor.open(f,ParcelFileDescriptor.MODE_READ_ONLY);
        return new AssetFileDescriptor(fd,0,f.length());
    }
    @Override public String getType(Uri uri){
        int m=MATCHER.match(uri);
        if(m==ASSET){
            String n=uri.getLastPathSegment();
            if(n.endsWith(".webp"))return "image/webp";
            if(n.endsWith(".png"))return "image/png";
            if(n.endsWith(".opus"))return "audio/ogg";
            if(n.endsWith(".m4a"))return "audio/mp4";
            return null;
        }
        if(m==METADATA)return "vnd.android.cursor.dir/vnd."+BuildConfig.CONTENT_PROVIDER_AUTHORITY+".metadata";
        if(m==ONE_PACK)return "vnd.android.cursor.item/vnd."+BuildConfig.CONTENT_PROVIDER_AUTHORITY+".metadata";
        if(m==STICKERS)return "vnd.android.cursor.dir/vnd."+BuildConfig.CONTENT_PROVIDER_AUTHORITY+".stickers";
        return null;
    }
    @Override public Uri insert(Uri uri,ContentValues values){throw new UnsupportedOperationException();}
    @Override public int delete(Uri uri,String s,String[] a){throw new UnsupportedOperationException();}
    @Override public int update(Uri uri,ContentValues v,String s,String[] a){throw new UnsupportedOperationException();}
}
